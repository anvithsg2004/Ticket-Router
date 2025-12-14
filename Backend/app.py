import os
import re
import sys
import importlib
import joblib
import numpy as np
from datetime import datetime, timezone
from flask import Flask, request, jsonify
from flask_cors import CORS
from pymongo import MongoClient, ASCENDING, DESCENDING

# -----------------------------
# Config
# -----------------------------
PKL_PATH = os.environ.get("PKL_PATH", "outputs/inference_pipeline.pkl")
BEST_DIR = os.environ.get(
    "BEST_DIR",
    os.path.join(os.path.dirname(__file__), "outputs", "xlmr_run", "best_model"),
)
MODEL_DEVICE = os.environ.get("MODEL_DEVICE", "cpu")
MONGO_URI = os.environ.get("MONGO_URI", "mongodb://localhost:27017/BAPROJECT")
PORT = int(os.environ.get("PORT", "8000"))

# -----------------------------
# App & DB
# -----------------------------
app = Flask(__name__)
CORS(app)

client = MongoClient(MONGO_URI)
db = client["BAPROJECT"]
predictions = db["predictions"]
predictions.create_index([("ticket_id", ASCENDING)], unique=True)
predictions.create_index([("created_at", DESCENDING)])


# -----------------------------
# Loader
# -----------------------------
def _alias_pipeline_module():
    here = os.path.dirname(__file__)
    if here not in sys.path:
        sys.path.insert(0, here)
    mod = importlib.import_module("inference_pipeline_def")
    sys.modules["__main__"] = mod
    return mod


def _construct_from_best_dir():
    from inference_pipeline_def import InferencePipeline
    print(f"[INFO] Constructing pipeline from BEST_DIR={BEST_DIR} (device={MODEL_DEVICE})")
    return InferencePipeline(BEST_DIR, device=MODEL_DEVICE, max_length=256)


def load_pipeline(pkl_path: str):
    if not os.path.exists(pkl_path) or os.path.getsize(pkl_path) < 1024:
        print(f"[WARN] Pickle not found or too small: {pkl_path} -> building from best_model/")
        return _construct_from_best_dir()

    print(f"[INFO] Loading pickle: {pkl_path}")
    try:
        return joblib.load(pkl_path)
    except AttributeError as e:
        print("[WARN] AttributeError while loading pickle -> aliasing module and retrying:", e)
        _alias_pipeline_module()
        try:
            return joblib.load(pkl_path)
        except Exception as e2:
            print("[WARN] Still failed to load pickle after alias. Falling back to best_model/:", e2)
            return _construct_from_best_dir()
    except Exception as e:
        print("[WARN] joblib load failed (pickle may be corrupt). Falling back to best_model/:", e)
        return _construct_from_best_dir()


pipe = load_pipeline(PKL_PATH)


def _labels_from_attr(obj, attr_name):
    labels = getattr(obj, attr_name, None)
    if labels is None:
        return None
    if isinstance(labels, dict):
        return [labels[i] for i in sorted(labels.keys())]
    return list(labels)


QUEUE_LABELS = _labels_from_attr(pipe, "queue_classes")
TYPE_LABELS = _labels_from_attr(pipe, "type_classes")
PRIO_LABELS = _labels_from_attr(pipe, "inv_priority")


# -----------------------------
# Helpers
# -----------------------------
def sanitize_preview(text: str, limit: int = 240) -> str:
    if not text:
        return ""
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return (text[:limit] + "…") if len(text) > limit else text


def probs_to_dict(probs, labels):
    if probs is None:
        return {}
    arr = np.asarray(probs).ravel()
    labels = labels if (labels and len(labels) == len(arr)) else [str(i) for i in range(len(arr))]
    return {labels[i]: float(arr[i]) for i in range(len(arr))}


def topk(probs, labels, k=3):
    if probs is None:
        return []
    arr = np.asarray(probs).ravel()
    k = max(1, min(int(k or 3), 10))
    idx = np.argsort(-arr)[:k]
    labels = labels if (labels and len(labels) == len(arr)) else [str(i) for i in range(len(arr))]
    return [{"label": labels[i], "prob": float(arr[i])} for i in idx]


# -----------------------------
# Routes
# -----------------------------
@app.get("/health")
def health():
    return jsonify({"status": "ok"}), 200


@app.post("/predict")
def predict():
    data = request.get_json(silent=True) or {}
    ticket_id = data.get("ticket_id")
    subject = data.get("subject") or ""
    body = data.get("body")
    language = data.get("language") or "en"
    topk_k = int(data.get("topk") or 3)

    if not ticket_id:
        return jsonify({"error": "ticket_id is required"}), 400
    if not body:
        return jsonify({"error": "body is required"}), 400

    res = pipe.predict_one(subject, body, language, return_proba=True)

    queue_pred = res.get("queue")
    type_pred = res.get("type")
    priority_pred = res.get("priority")
    q_probs = res.get("queue_proba")
    t_probs = res.get("type_proba")
    p_probs = res.get("priority_proba")

    now = datetime.now(timezone.utc)
    doc = {
        "ticket_id": str(ticket_id),
        "language": str(language),
        "subject": str(subject),
        "queue_pred": str(queue_pred),
        "type_pred": str(type_pred),
        "priority_pred": str(priority_pred),
        "timestamp": now.isoformat().replace("+00:00", "Z"),
        "created_at": now,
        "clean_body": sanitize_preview(body),
        "confidences": {
            "queue": probs_to_dict(q_probs, QUEUE_LABELS),
            "type": probs_to_dict(t_probs, TYPE_LABELS),
            "priority": probs_to_dict(p_probs, PRIO_LABELS),
        },
        "queue_topk": topk(q_probs, QUEUE_LABELS, topk_k),
        "type_topk": topk(t_probs, TYPE_LABELS, topk_k),
        "priority_topk": topk(p_probs, PRIO_LABELS, topk_k),
    }

    predictions.update_one({"ticket_id": doc["ticket_id"]}, {"$set": doc}, upsert=True)

    returned = dict(doc)
    returned.pop("created_at", None)
    return jsonify(returned), 200


@app.get("/results")
def results():
    limit = int(request.args.get("limit", "200"))
    queue = request.args.get("queue")
    priority = request.args.get("priority")

    filt = {}
    if queue:
        filt["queue_pred"] = queue
    if priority:
        filt["priority_pred"] = priority

    cursor = predictions.find(filt).sort("created_at", DESCENDING).limit(max(1, min(limit, 1000)))
    out = []
    for d in cursor:
        d.pop("_id", None)
        d.pop("created_at", None)
        out.append(d)
    return jsonify(out), 200


@app.get("/labels")
def get_labels():
    return jsonify(
        {
            "queues": QUEUE_LABELS or [],
            "types": TYPE_LABELS or [],
            "priorities": PRIO_LABELS or [],
        }
    ), 200


@app.post("/update_labels")
def update_labels():
    data = request.get_json(silent=True) or {}
    ticket_id = data.get("ticket_id")

    if not ticket_id:
        return jsonify({"error": "ticket_id is required"}), 400

    update = {}

    q = data.get("queue_pred")
    t = data.get("type_pred")
    p = data.get("priority_pred")

    if q is not None:
        q = str(q)
        if QUEUE_LABELS and q not in QUEUE_LABELS:
            return jsonify({"error": "invalid queue label"}), 400
        update["queue_pred"] = q

    if t is not None:
        t = str(t)
        if TYPE_LABELS and t not in TYPE_LABELS:
            return jsonify({"error": "invalid type label"}), 400
        update["type_pred"] = t

    if p is not None:
        p = str(p)
        if PRIO_LABELS and p not in PRIO_LABELS:
            return jsonify({"error": "invalid priority label"}), 400
        update["priority_pred"] = p

    if not update:
        return jsonify({"error": "no valid fields to update"}), 400

    res = predictions.update_one(
        {"ticket_id": str(ticket_id)},
        {"$set": update},
        upsert=False,
    )

    if res.matched_count == 0:
        return jsonify({"error": "ticket not found"}), 404

    return jsonify({"ok": True, "updated": update}), 200


@app.get("/_debug_attrs")
def debug_attrs():
    try:
        attrs = sorted(getattr(pipe, "__dict__", {}).keys())
        return jsonify({"attrs": attrs}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=PORT, debug=True)

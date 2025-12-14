# inference_pipeline_def.py
# InferencePipeline used by your pickle AND directly by the Flask app if needed.

from __future__ import annotations
import os
import re
import json
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from transformers import AutoTokenizer, AutoModel

MAX_LENGTH = 256


def normalize_space(x):
    if pd.isna(x):
        return ""
    s = str(x)
    s = re.sub(r"\\[rnt]+", " ", s)
    s = re.sub(r"(?i)<br\s*/?>", " ", s)
    s = s.replace("\r\n", " ").replace("\r", " ").replace("\n", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def build_text(subject, body, language="en"):
    s = normalize_space(subject)
    b = normalize_space(body)
    lang = (language or "en").lower()
    subj_block = f"[SUBJECT] {s} [/SUBJECT]" if len(s) > 0 else ""
    body_block = f"[BODY] {b} [/BODY]" if len(b) > 0 else ""
    main = (subj_block + " " + body_block).strip()
    return f"[LANG={lang}] {main}".strip()


class MultiTaskXLMR(nn.Module):
    def __init__(self, name, n_queue, n_type, n_prio):
        super().__init__()
        self.backbone = AutoModel.from_pretrained(name)
        hs = self.backbone.config.hidden_size
        self.drop = nn.Dropout(0.2)
        self.head_q = nn.Linear(hs, n_queue)
        self.head_t = nn.Linear(hs, n_type)
        self.head_p = nn.Linear(hs, n_prio)

    def forward(self, input_ids, attention_mask):
        out = self.backbone(
            input_ids=input_ids,
            attention_mask=attention_mask,
            return_dict=True
        )
        cls = self.drop(out.last_hidden_state[:, 0, :])  # CLS token
        return self.head_q(cls), self.head_t(cls), self.head_p(cls)


class InferencePipeline:
    def __init__(self, best_dir, device="cpu", max_length=256):
        self.best_dir = best_dir
        self.device = torch.device(device)
        self.max_length = max_length

        # Load config + encoders
        with open(os.path.join(best_dir, "config.json"), "r", encoding="utf-8") as f:
            cfg = json.load(f)
        with open(os.path.join(best_dir, "encoders.json"), "r", encoding="utf-8") as f:
            enc = json.load(f)

        self.model_name = cfg["model_name"]
        self.n_queue = int(cfg["n_queue"])
        self.n_type = int(cfg["n_type"])
        self.n_prio = int(cfg["n_prio"])

        # label vocab
        self.queue_classes = enc["queue_classes"]  # list[str]
        self.type_classes = enc["type_classes"]  # list[str]
        # priority_map should be label->index; invert to index->label
        self.priority_map = enc["priority_map"]
        self.inv_priority = {v: k for k, v in self.priority_map.items()}

        # tokenizer + model weights from best_dir
        self.tokenizer = AutoTokenizer.from_pretrained(best_dir, use_fast=True)
        self.model = MultiTaskXLMR(self.model_name, self.n_queue, self.n_type, self.n_prio)
        state = torch.load(os.path.join(best_dir, "pytorch_model.bin"), map_location="cpu")
        self.model.load_state_dict(state, strict=True)
        self.model.to(self.device)
        self.model.eval()

    def _encode(self, texts):
        return self.tokenizer(
            texts,
            truncation=True,
            max_length=self.max_length,
            return_tensors="pt",
            padding=True
        )

    @torch.no_grad()
    def predict_batch(self, subjects, bodies, languages=None, return_proba=True):
        if languages is None:
            languages = ["en"] * len(subjects)
        texts = [build_text(s, b, l) for s, b, l in zip(subjects, bodies, languages)]
        enc = self._encode(texts)
        enc = {k: v.to(self.device) for k, v in enc.items()}

        oq, ot, op = self.model(enc["input_ids"], enc["attention_mask"])
        q_id = torch.argmax(oq, dim=1).cpu().numpy()
        t_id = torch.argmax(ot, dim=1).cpu().numpy()
        p_id = torch.argmax(op, dim=1).cpu().numpy()

        q = [self.queue_classes[i] for i in q_id]
        t = [self.type_classes[i] for i in t_id]
        p = [self.inv_priority[i] for i in p_id]

        out = {"queue": q, "type": t, "priority": p}
        if return_proba:
            out["queue_proba"] = torch.softmax(oq, dim=1).cpu().numpy()
            out["type_proba"] = torch.softmax(ot, dim=1).cpu().numpy()
            out["priority_proba"] = torch.softmax(op, dim=1).cpu().numpy()
        return out

    @torch.no_grad()
    def predict_one(self, subject, body, language="en", return_proba=True):
        r = self.predict_batch([subject], [body], [language], return_proba=return_proba)
        out = {k: (v[0] if isinstance(v, (list, np.ndarray)) else v) for k, v in r.items()}
        return out


# Optional: build a fresh pickle if you run this file directly.
if __name__ == "__main__":
    BEST_DIR = os.path.join("outputs", "xlmr_run", "best_model")
    OUT_PKL = os.path.join("outputs", "inference_pipeline.pkl")
    DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
    os.makedirs(os.path.dirname(OUT_PKL), exist_ok=True)
    pipe = InferencePipeline(BEST_DIR, device=DEVICE, max_length=MAX_LENGTH)
    import joblib

    joblib.dump(pipe, OUT_PKL)
    print(f"Saved pickle: {OUT_PKL}")

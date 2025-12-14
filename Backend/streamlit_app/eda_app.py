# Ticket EDA – Streamlit app
# Focus: inputs = subject, body, language; targets = type, queue, priority
# Unused columns (answer, version, tag_1..tag_8) are ignored.

import os
import re
import pandas as pd
import matplotlib.pyplot as plt
import streamlit as st
from sklearn.feature_extraction.text import TfidfVectorizer

st.set_page_config(page_title="Ticket EDA", layout="wide")
st.title("Ticket EDA (Subject / Body / Language → Type, Queue, Priority)")

# Defaults (edit if needed)
DEFAULT_CSV = os.environ.get("CSV_PATH", r"C:\College\7th Sem\BA Project\EDA\train.csv")
API_BASE = os.environ.get("API_BASE", "http://127.0.0.1:8000")

with st.sidebar:
    st.header("Load dataset")
    csv_path = st.text_input("CSV path", DEFAULT_CSV)
    sample_n = st.number_input("Optional sample size (0 = all)", min_value=0, value=0, step=1000)
    run_btn = st.button("Run EDA")


def normalize_space(x: str) -> str:
    if pd.isna(x):
        return ""
    s = str(x)
    s = re.sub(r"\\[rnt]+", " ", s)
    s = re.sub(r"(?i)<br\s*/?>", " ", s)
    s = s.replace("\r\n", " ").replace("\r", " ").replace("\n", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def load_and_clean(path: str) -> pd.DataFrame:
    df = pd.read_csv(path)
    cm = {c.lower(): c for c in df.columns}

    # Keep only relevant columns if present
    needed_keys = ["subject", "body", "language", "type", "queue", "priority"]
    present = [cm[k] for k in needed_keys if k in cm]
    df = df[present].copy()

    # Rename to canonical names
    rename_map = {cm[k]: k for k in cm.keys() if k in needed_keys}
    df = df.rename(columns=rename_map)

    # Clean inputs
    if "subject" in df: df["subject"] = df["subject"].map(normalize_space)
    if "body" in df: df["body"] = df["body"].map(normalize_space)
    if "language" in df:
        df["language"] = df["language"].fillna("en").astype(str).str.lower().str.strip()

    # Minimal sanity columns (in case some missing)
    for col in ["subject", "body", "language", "type", "queue", "priority"]:
        if col not in df.columns:
            df[col] = "" if col in ("subject", "body", "language") else "UNKNOWN"

    # Derived
    df["subject_words"] = df["subject"].str.split().map(lambda x: len(x) if isinstance(x, list) else 0)
    df["body_words"] = df["body"].str.split().map(lambda x: len(x) if isinstance(x, list) else 0)
    return df


def barplot(series, title):
    fig, ax = plt.subplots()
    series.value_counts(dropna=False).plot(kind="bar", ax=ax)
    ax.set_title(title)
    ax.set_ylabel("Count")
    ax.set_xlabel("")
    st.pyplot(fig, clear_figure=True)


def crosstab_plot(a, b, title):
    ct = pd.crosstab(a, b)
    st.dataframe(ct, use_container_width=True)
    fig, ax = plt.subplots()
    ct.plot(kind="bar", stacked=True, ax=ax, legend=True)
    ax.set_title(title)
    st.pyplot(fig, clear_figure=True)


def top_tfidf(texts, topn=20, ngram=(1, 1), min_df=3):
    vect = TfidfVectorizer(lowercase=True, strip_accents="unicode", ngram_range=ngram, min_df=min_df,
                           max_features=50000)
    X = vect.fit_transform(texts.fillna("").astype(str))
    vocab = vect.get_feature_names_out()
    import numpy as np
    scores = np.asarray(X.mean(axis=0)).ravel()
    idx = scores.argsort()[::-1][:topn]
    return pd.DataFrame({"term": vocab[idx], "score": scores[idx]})


if run_btn:
    try:
        df = load_and_clean(csv_path)
        if sample_n and sample_n > 0 and sample_n < len(df):
            df = df.sample(sample_n, random_state=42).reset_index(drop=True)

        st.subheader("Preview")
        st.dataframe(df.head(25), use_container_width=True)

        # Metrics
        c1, c2, c3, c4 = st.columns(4)
        with c1:
            st.metric("Rows", len(df))
        with c2:
            st.metric("Unique languages", df["language"].nunique())
        with c3:
            st.metric("Empty subjects", int((df["subject_words"] == 0).sum()))
        with c4:
            st.metric("Empty bodies", int((df["body_words"] == 0).sum()))

        st.subheader("Targets: Distributions")
        colA, colB, colC = st.columns(3)
        with colA:
            barplot(df["type"], "Type")
        with colB:
            barplot(df["queue"], "Queue")
        with colC:
            barplot(df["priority"], "Priority")

        st.subheader("Input diagnostics")
        d1, d2 = st.columns(2)
        with d1:
            fig, ax = plt.subplots()
            df["subject_words"].plot(kind="hist", bins=40, ax=ax, title="Subject word count")
            st.pyplot(fig, clear_figure=True)
        with d2:
            fig, ax = plt.subplots()
            df["body_words"].plot(kind="hist", bins=40, ax=ax, title="Body word count")
            st.pyplot(fig, clear_figure=True)

        st.subheader("Language")
        barplot(df["language"], "Language distribution")

        st.subheader("Relationships")
        crosstab_plot(df["type"], df["queue"], "Type × Queue")
        crosstab_plot(df["type"], df["priority"], "Type × Priority")
        crosstab_plot(df["queue"], df["priority"], "Queue × Priority")

        st.subheader("Top terms (TF-IDF) from Body")
        t1, t2 = st.columns(2)
        with t1:
            st.caption("Unigrams")
            st.dataframe(top_tfidf(df["body"], topn=20, ngram=(1, 1)), use_container_width=True)
        with t2:
            st.caption("Bigrams")
            st.dataframe(top_tfidf(df["body"], topn=20, ngram=(2, 2)), use_container_width=True)

        # Optional: try your backend model on a chosen row
        st.subheader("Try model on one row (optional)")
        import requests

        idx = st.number_input("Row index", min_value=0, max_value=max(0, len(df) - 1), value=0, step=1)
        if st.button("Predict selected row"):
            row = df.iloc[int(idx)]
            payload = {
                "ticket_id": f"EDA-{int(idx)}",
                "language": str(row["language"] or "en"),
                "subject": str(row["subject"] or ""),
                "body": str(row["body"] or ""),
                "topk": 3,
            }
            try:
                r = requests.post(f"{API_BASE}/predict", json=payload, timeout=30)
                st.json(r.json())
            except Exception as e:
                st.error(f"Prediction failed: {e}")

    except Exception as e:
        st.error(f"Failed to run EDA: {e}")
        st.exception(e)
else:
    st.info("Set the CSV path and click **Run EDA**.")

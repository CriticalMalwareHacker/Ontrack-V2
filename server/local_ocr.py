"""Run the local OCR model and stream text boxes back to the Node server."""
import base64
import contextlib
import json
import os
from pathlib import Path
import sys

os.environ.setdefault("PADDLE_PDX_CACHE_HOME", str(Path(__file__).resolve().parent.parent / ".ocr-models"))
os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")
os.environ.setdefault("PADDLE_PDX_MODEL_SOURCE", "BOS")

def main():
    with contextlib.redirect_stdout(sys.stderr):
        import cv2
        import numpy as np
        from paddleocr import PaddleOCR

        model = PaddleOCR(
            text_detection_model_name="PP-OCRv5_mobile_det",
            text_recognition_model_name="en_PP-OCRv5_mobile_rec",
            use_doc_orientation_classify=False,
            use_doc_unwarping=False,
            use_textline_orientation=False,
            device="cpu",
            enable_mkldnn=False,
            cpu_threads=4,
            text_det_limit_side_len=2048,
            text_det_limit_type="max",
            text_rec_score_thresh=0.3,
        )
    print(json.dumps({"ready": True}), flush=True)
    for line in sys.stdin:
        try:
            raw = np.frombuffer(base64.b64decode(line), dtype=np.uint8)
            image = cv2.imdecode(raw, cv2.IMREAD_COLOR)
            height, width = image.shape[:2]
            with contextlib.redirect_stdout(sys.stderr):
                result = model.predict(image)[0]
            detections = [
                {
                    "text_prediction": {"text": text, "confidence": float(score)},
                    "bounding_box": {
                        "points": [{"x": float(x) / width, "y": float(y) / height} for x, y in polygon]
                    },
                }
                for text, score, polygon in zip(result["rec_texts"], result["rec_scores"], result["rec_polys"])
            ]
            print(json.dumps({"detections": detections}), flush=True)
        except Exception as error:
            print(json.dumps({"error": str(error)}), flush=True)

if __name__ == "__main__":
    main()

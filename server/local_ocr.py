"""Run the bundled PP-OCR models locally and return normalized text boxes."""
import base64
import contextlib
import json
import sys


def main():
    with contextlib.redirect_stdout(sys.stderr):
        import cv2
        import numpy as np
        from rapidocr import RapidOCR

        model = RapidOCR(params={
            "Global.use_cls": False,
            "Global.text_score": 0.35,
            "EngineConfig.onnxruntime.intra_op_num_threads": 4,
            "EngineConfig.onnxruntime.inter_op_num_threads": 1,
        })

    print(json.dumps({"ready": True}), flush=True)
    for line in sys.stdin:
        if not line.strip():
            continue
        try:
            raw = np.frombuffer(base64.b64decode(line), dtype=np.uint8)
            image = cv2.imdecode(raw, cv2.IMREAD_COLOR)
            if image is None:
                raise ValueError("Could not decode the rendered PDF page.")
            height, width = image.shape[:2]
            with contextlib.redirect_stdout(sys.stderr):
                result = model(image)

            detections = []
            if result.boxes is not None:
                for text, score, polygon in zip(result.txts, result.scores, result.boxes):
                    detections.append({
                        "text_prediction": {"text": text, "confidence": float(score)},
                        "bounding_box": {"points": [
                            {"x": float(x) / width, "y": float(y) / height}
                            for x, y in polygon
                        ]},
                    })
            print(json.dumps({"detections": detections}), flush=True)
        except Exception as error:
            print(json.dumps({"error": str(error)}), flush=True)


if __name__ == "__main__":
    main()

"""Εναλλακτική εκπαίδευση χωρίς Google Colab (τοπικά, Kaggle, Lightning AI κ.λπ.).

Χρήση:
    pip install ultralytics onnx onnxslim
    python3 train_local.py ekpaidefsi.zip

Παράγει τα model.onnx (960x960, opset=12) και classes.json στον φάκελο της εφαρμογής.
"""

from pathlib import Path
import json
import shutil
import sys
import zipfile


def main():
    if len(sys.argv) < 2:
        print("Χρήση: python3 train_local.py <ekpaidefsi.zip> [epochs=50] [model=yolo11n.pt]")
        sys.exit(1)

    zip_path = Path(sys.argv[1]).resolve()
    epochs = int(sys.argv[2]) if len(sys.argv) > 2 else 50
    base_model = sys.argv[3] if len(sys.argv) > 3 else "yolo11n.pt"

    if not zip_path.exists():
        print(f"Δεν βρέθηκε το αρχείο: {zip_path}")
        sys.exit(1)

    data_dir = Path("dataset_akarea")
    if data_dir.exists():
        shutil.rmtree(data_dir)
    data_dir.mkdir(parents=True, exist_ok=True)

    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(data_dir)

    data_yaml = data_dir / "data.yaml"
    if not data_yaml.exists():
        print("Λείπει το data.yaml μέσα στο zip.")
        sys.exit(1)

    # Κάνε το path απόλυτο ώστε το ultralytics να βρίσκει σωστά train/valid/test
    yaml_text = data_yaml.read_text(encoding="utf-8")
    if "path:" not in yaml_text:
        data_yaml.write_text(f"path: {data_dir.resolve()}\n{yaml_text}", encoding="utf-8")

    from ultralytics import YOLO

    model = YOLO(base_model)
    results = model.train(
        data=str(data_yaml.resolve()),
        epochs=epochs,
        imgsz=960,
        project="runs_akarea",
        name="train",
        exist_ok=True,
    )

    best_pt = Path(results.save_dir) / "weights" / "best.pt"
    best_model = YOLO(str(best_pt))
    exported = Path(best_model.export(format="onnx", imgsz=960, opset=12, simplify=True))

    shutil.copy2(exported, Path("model.onnx"))
    names = best_model.names
    classes = [names[i] for i in sorted(names)] if isinstance(names, dict) else list(names)
    Path("classes.json").write_text(json.dumps(classes, ensure_ascii=False, indent=2), encoding="utf-8")

    print("Έτοιμα τα αρχεία: model.onnx και classes.json")


if __name__ == "__main__":
    main()

"""Download the optional English narration model and expose its existing duration prediction."""
import hashlib
import pathlib
import urllib.request

import onnx
from onnx import helper, TensorProto

folder = pathlib.Path(".voices")
folder.mkdir(exist_ok=True)
base = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
for name, checksum in {
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
    "kokoro-v1.0.onnx": "7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5",
}.items():
    path = folder / name
    if not path.exists():
        urllib.request.urlretrieve(base + name, path)
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != checksum:
            raise ValueError(f"Unexpected checksum for {name}")

model = onnx.load(folder / "kokoro-v1.0.onnx")
accumulator = next(n for n in model.graph.node if n.name == "/encoder/CumSum")
model.graph.node.append(helper.make_node("Cast", [accumulator.input[0]], ["duration"], to=TensorProto.INT64))
model.graph.output.append(helper.make_tensor_value_info("duration", TensorProto.INT64, ["tokens_length"]))
onnx.save(model, folder / "timed.onnx")

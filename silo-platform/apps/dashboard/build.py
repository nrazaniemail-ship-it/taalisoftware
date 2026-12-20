import json,sys
from pathlib import Path
d=Path(__file__).parent
r=Path(sys.argv[1]).read_text(encoding="utf-8")
(Path(sys.argv[2])).write_text((d/"template.html").read_text(encoding="utf-8").replace("__DATA__",r),encoding="utf-8")

import json
import sys
from pathlib import Path
from mcp.server.fastmcp import FastMCP

project = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
shots = project["shots"]
server = FastMCP("DSH Director Canvas")

@server.tool(description="汇总启动时指定的本地工程")
def director_summary() -> dict:
    return {"schema": project["director"]["schema"], "shots": len(shots), "seconds": project["total"]}

@server.tool(description="按从 1 开始的镜号读取镜头参数与首尾机位")
def director_shot(number: int) -> dict:
    if not 1 <= number <= len(shots):
        raise ValueError("镜号越界")
    shot = shots[number - 1]
    curve = shot["trajectory"]
    return {"move": shot["move"], "seconds": shot["duration"], "start": curve[0]["eye"], "end": curve[-1]["eye"]}

server.run(transport="stdio")

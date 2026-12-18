"""Beyond the Terminal API.

backend/mcp is our tools folder. The installed MCP SDK is also imported as
`mcp`, so this directory has to sit behind site-packages on sys.path.
"""

import sys
from pathlib import Path

_BACKEND = Path(__file__).resolve().parent.parent
sys.path[:] = [entry for entry in sys.path if Path(entry or ".").resolve() != _BACKEND]
if str(_BACKEND) not in sys.path:
    sys.path.append(str(_BACKEND))

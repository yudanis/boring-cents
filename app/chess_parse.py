#!/usr/bin/env python3
"""Extract a chess move list + explanations from a user prompt using python-chess."""
import json
import re
import sys

import chess

SAN = (
    r"(?:O-O(?:-O)?|"
    r"[KQRBN](?:[a-h]|[1-8])?x?[a-h][1-8]|"
    r"[a-h](?:x[a-h])?[1-8](?:=[QRBN])?)"
    r"[+#]?[!?]{0,2}"
)

SEQUENCE_RE = re.compile(
    r"(?<!\w)\d+\.(?:\.\.)?\s*" + SAN + r"(?:\s+(?:(?:\d+\.(?:\.\.)?\s*)?" + SAN + r")){2,}"
)
NUMBER_RE = re.compile(r"\b\d+\.(?:\.\.)?")
TOKEN_RE = re.compile(r"\b" + SAN + r"\b|O-O(?:-O)?[+#]?[!?]{0,2}")
DESC_RE = re.compile(
    r"^\s*[-*\u2022]?\s*(\d+)\s*\.{0,3}\s*(O-O(?:-O)?|"
    r"[KQRBN](?:[a-h]|[1-8])?x?[a-h][1-8]|"
    r"[a-h](?:x[a-h])?[1-8](?:=[QRBN])?)"
    r"[+#]?[!?]{0,2}\s*[:\-\u2013\u2014]\s*(.+?)\s*$",
    re.MULTILINE,
)


def sanitize_for_parse(token: str) -> str:
    return re.sub(r"[!?]+$", "", token.strip())


def parse_tokens(tokens):
    board = chess.Board()
    plies = []
    for token in tokens:
        clean = sanitize_for_parse(token)
        if not clean:
            continue
        try:
            move = board.parse_san(clean)
        except Exception:
            break
        color = "w" if board.turn == chess.WHITE else "b"
        fullmove = board.fullmove_number
        from_sq = chess.square_name(move.from_square)
        to_sq = chess.square_name(move.to_square)
        san = board.san(move)
        board.push(move)
        plies.append(
            {
                "san": token,
                "sanClean": san,
                "from": from_sq,
                "to": to_sq,
                "color": color,
                "fullmove": fullmove,
                "label": f"{fullmove}{'.' if color == 'w' else '...'}{san}",
                "fen": board.fen(),
                "check": board.is_check(),
                "mate": board.is_checkmate(),
            }
        )
    return plies


def extract_plies(text):
    best = []
    for match in SEQUENCE_RE.finditer(text):
        segment = match.group(0)
        cleaned = NUMBER_RE.sub(" ", segment)
        tokens = [m.group(0) for m in TOKEN_RE.finditer(cleaned)]
        plies = parse_tokens(tokens)
        if len(plies) > len(best):
            best = plies
    return best


def extract_descriptions(text):
    entries = []
    for match in DESC_RE.finditer(text):
        number = int(match.group(1))
        san = match.group(2)
        desc = re.sub(r"\s+", " ", match.group(3)).strip()
        if desc:
            entries.append({"number": number, "san": san.lower(), "desc": desc})
    return entries


def main():
    payload = json.loads(sys.stdin.read() or "{}")
    text = str(payload.get("text") or "")
    plies = extract_plies(text)
    if len(plies) < 3:
        print(json.dumps({"plies": []}))
        return
    descriptions = extract_descriptions(text)
    if descriptions:
        if len(descriptions) == len(plies):
            for i, ply in enumerate(plies):
                ply["description"] = descriptions[i]["desc"]
        else:
            for ply in plies:
                base = re.sub(r"[+#]|[!?]+$", "", ply["san"]).lower()
                match = next(
                    (
                        d
                        for d in descriptions
                        if d["number"] == ply["fullmove"]
                        and d["san"] == re.sub(r"[+#]|[!?]+$", "", base)
                    ),
                    None,
                )
                if match:
                    ply["description"] = match["desc"]
    title = ""
    m = re.search(r"titled\s*:?\s*[\"“]([^\"”\n]+)[\"”]", text, re.IGNORECASE)
    if not m:
        m = re.search(r"titled\s*:?\s*([^\n]+)", text, re.IGNORECASE)
    if m:
        title = m.group(1).strip().strip("\"'“”")
    orientation = "white"
    if re.search(r"black\s+(?:pieces?\s+)?(?:at\s+the\s+bottom|on\s+the\s+bottom)", text, re.I):
        orientation = "black"
    print(
        json.dumps(
            {
                "title": title,
                "orientation": orientation,
                "plies": plies,
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Launcher local em Python puro para o dfieldX v2.0 (2026)."""

import functools
import os
import socket
import sys
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:
        pass


def find_free_port(host: str = "127.0.0.1") -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind((host, 0))
        return int(s.getsockname()[1])


def main() -> int:
    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.abspath(os.path.join(script_dir, ".."))
    index_file = os.path.join(project_root, "index.html")

    if not os.path.isfile(index_file):
        print(f"Erro: index.html não encontrado em {project_root}", file=sys.stderr)
        return 1

    host = "127.0.0.1"
    port = find_free_port(host)
    handler = functools.partial(QuietHandler, directory=project_root)

    try:
        server = ThreadingHTTPServer((host, port), handler)
    except OSError as exc:
        print(f"Erro ao iniciar servidor HTTP local: {exc}", file=sys.stderr)
        return 1

    url = f"http://{host}:{port}/index.html"
    print(f"dfieldX v2.0 (2026) rodando localmente em: {url}")
    print("Pressione Ctrl+C no terminal para encerrar.")

    threading.Timer(0.4, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever(poll_interval=0.25)
    except KeyboardInterrupt:
        print("\nEncerrando servidor local do dfieldX v2.0...")
    finally:
        server.server_close()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())

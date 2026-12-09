#!/usr/bin/env bash
docker rm -f kanban >/dev/null 2>&1 && echo "Kanban stopped" || echo "Kanban was not running"

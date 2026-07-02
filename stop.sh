#!/usr/bin/env bash

# stop.sh - Script para detener servidores de SRS
# Autor: Antigravity

# Colores para la terminal
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color
BOLD='\033[1m'

echo -e "${BOLD}${CYAN}"
echo "================================================================="
echo "   ⚡ SRS (Sistema de Gestión de Donaciones y Rescate) ⚡"
echo "                      Deteniendo Servicios"
echo "================================================================="
echo -e "${NC}"

DETENIDO=false

# 1. Intentar detener mediante el archivo de bloqueo de Next.js
if [ -f ".next/dev/lock" ]; then
    LOCK_CONTENT=$(cat .next/dev/lock)
    LOCK_PID=$(echo "$LOCK_CONTENT" | jq -r '.pid' 2>/dev/null || grep -o '"pid":[0-9]*' .next/dev/lock | cut -d: -f2 || true)
    LOCK_PORT=$(echo "$LOCK_CONTENT" | jq -r '.port' 2>/dev/null || grep -o '"port":[0-9]*' .next/dev/lock | cut -d: -f2 || true)
    
    if [ -n "$LOCK_PID" ] && kill -0 "$LOCK_PID" 2>/dev/null; then
        echo -e "${YELLOW}Deteniendo servidor Next.js activo (PID: ${LOCK_PID}, Puerto: ${LOCK_PORT})...${NC}"
        kill "$LOCK_PID" 2>/dev/null || true
        sleep 2
        if kill -0 "$LOCK_PID" 2>/dev/null; then
             echo -e "${YELLOW}El proceso no respondió al intento inicial. Forzando detención (kill -9)...${NC}"
             kill -9 "$LOCK_PID" 2>/dev/null || true
             sleep 1
        fi
        echo -e "${GREEN}✓ Servidor detenido desde archivo de bloqueo (.next/dev/lock).${NC}"
        DETENIDO=true
    fi
fi

# 2. Búsqueda de procesos huérfanos o alternativos del proyecto
PROJECT_DIR=$(pwd)
PID_LIST=$(pgrep -f "next-server" || true)

for pid in $PID_LIST; do
    if kill -0 "$pid" 2>/dev/null; then
        # Obtener comando de /proc o ps de forma portable y limpia
        CMD_LINE=$(tr '\0' ' ' < "/proc/$pid/cmdline" 2>/dev/null || ps -p "$pid" -o args= 2>/dev/null || true)
        if [[ "$CMD_LINE" == *"$PROJECT_DIR"* || "$CMD_LINE" == *"next dev"* || "$CMD_LINE" == *"next start"* ]]; then
            echo -e "${YELLOW}Deteniendo proceso del proyecto detectado (PID: ${pid}, Comando: ${CMD_LINE})...${NC}"
            kill "$pid" 2>/dev/null || true
            sleep 1
            if kill -0 "$pid" 2>/dev/null; then
                kill -9 "$pid" 2>/dev/null || true
            fi
            echo -e "${GREEN}✓ Proceso adicional detenido.${NC}"
            DETENIDO=true
        fi
    fi
done

if [ "$DETENIDO" = false ]; then
    echo -e "${GREEN}No se encontraron servidores de Next.js activos para este proyecto.${NC}"
else
    echo -e "\n${GREEN}✓ Todos los servicios se han detenido correctamente.${NC}"
fi

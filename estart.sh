#!/usr/bin/env bash

# estart.sh - Script de inicio y verificación para SRS (Sistema de Gestión de Donaciones y Rescate Autónomo)
# Autor: Antigravity

set -e

# Colores para la terminal
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color
BOLD='\033[1m'

echo -e "${BOLD}${CYAN}"
echo "================================================================="
echo "   ⚡ SRS (Sistema de Gestión de Donaciones y Rescate) ⚡"
echo "               Script de Inicialización y Diagnóstico"
echo "================================================================="
echo -e "${NC}"

# Procesar argumentos de línea de comandos
MODO=""
for arg in "$@"; do
    case $arg in
        --dev|-d)
            MODO="1"
            ;;
        --prod|-p)
            MODO="2"
            ;;
        --install-only|-i)
            MODO="3"
            ;;
    esac
done

# 1. Verificar Node.js
echo -e "${BOLD}[1/5] Verificando entorno de ejecución Node.js...${NC}"
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Error: Node.js no está instalado. Por favor instala Node.js (v18+).${NC}"
    exit 1
fi
NODE_VERSION=$(node -v)
echo -e "${GREEN}✓ Node.js está instalado (${NODE_VERSION})${NC}"

# 2. Verificar gestor de paquetes y dependencias
echo -e "\n${BOLD}[2/5] Verificando dependencias de Node.js...${NC}"
if [ -f "yarn.lock" ]; then
    PKG_MANAGER="yarn"
else
    PKG_MANAGER="npm"
fi

echo -e "${CYAN}Usando gestor de paquetes: ${PKG_MANAGER}${NC}"

if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}⚠️ node_modules no encontrado. Instalando dependencias necesarias con ${PKG_MANAGER}...${NC}"
    $PKG_MANAGER install
    echo -e "${GREEN}✓ Dependencias instaladas correctamente.${NC}"
else
    echo -e "${GREEN}✓ La carpeta node_modules existe.${NC}"
fi

# 3. Verificar archivo .env y base de datos
echo -e "\n${BOLD}[3/5] Verificando configuración de entorno (.env)...${NC}"
if [ ! -f ".env" ]; then
    echo -e "${RED}❌ Error: No se encontró el archivo .env en la raíz del proyecto.${NC}"
    echo -e "${YELLOW}Por favor, crea un archivo .env basándote en la configuración de tu base de datos.${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Archivo .env detectado.${NC}"

# Cargar variables del .env
export $(grep -v '^#' .env | xargs)

if [ -z "$DATABASE_URL" ]; then
    echo -e "${RED}❌ Error: DATABASE_URL no está definida en el archivo .env.${NC}"
    exit 1
fi

# 4. Probar conectividad con la base de datos mediante Node.js
echo -e "\n${BOLD}[4/5] Probando conexión a la base de datos...${NC}"
TEST_CONN_SCRIPT=$(cat << 'EOF'
const net = require('net');
const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("DATABASE_URL no encontrada en las variables de entorno.");
  process.exit(1);
}
try {
  const parsed = new URL(dbUrl);
  const host = parsed.hostname;
  const port = parsed.port || 5432;
  
  console.log(`Intentando conectar a ${host}:${port}...`);
  const socket = net.createConnection(port, host, () => {
    console.log("¡Conexión establecida con éxito!");
    socket.destroy();
    process.exit(0);
  });
  
  socket.setTimeout(6000);
  socket.on('error', (err) => {
    console.error("Fallo al conectar:", err.message);
    process.exit(1);
  });
  socket.on('timeout', () => {
    console.error("Tiempo de espera agotado (Timeout) después de 6 segundos.");
    socket.destroy();
    process.exit(1);
  });
} catch (e) {
  console.error("Formato inválido de DATABASE_URL:", e.message);
  process.exit(1);
}
EOF
)

if node -e "$TEST_CONN_SCRIPT"; then
    echo -e "${GREEN}✓ Base de datos alcanzable y activa.${NC}"
else
    echo -e "${RED}❌ Error: No se pudo conectar a la base de datos.${NC}"
    echo -e "${YELLOW}Por favor, verifica tus credenciales en el archivo .env y tu conexión a internet o base de datos.${NC}"
    exit 1
fi

# 5. Generar Prisma Client y empujar base de datos
echo -e "\n${BOLD}[5/5] Preparando Prisma ORM y Base de Datos...${NC}"
echo -e "${CYAN}Generando cliente de Prisma...${NC}"
npx prisma generate

echo -e "${CYAN}Sincronizando el esquema con la base de datos (prisma db push)...${NC}"
npx prisma db push

echo -e "${GREEN}✓ Prisma configurado y base de datos sincronizada.${NC}"

# Verificar si hay un servidor Next.js corriendo previamente en esta carpeta para evitar colisiones de caché
if [ -f ".next/dev/lock" ]; then
    LOCK_CONTENT=$(cat .next/dev/lock)
    LOCK_PID=$(echo "$LOCK_CONTENT" | jq -r '.pid' 2>/dev/null || grep -o '"pid":[0-9]*' .next/dev/lock | cut -d: -f2 || true)
    LOCK_PORT=$(echo "$LOCK_CONTENT" | jq -r '.port' 2>/dev/null || grep -o '"port":[0-9]*' .next/dev/lock | cut -d: -f2 || true)
    
    if [ -n "$LOCK_PID" ] && kill -0 "$LOCK_PID" 2>/dev/null; then
        echo -e "\n${YELLOW}⚠️ Se detectó otro servidor Next.js en ejecución en esta carpeta (PID: ${LOCK_PID}, Puerto: ${LOCK_PORT}).${NC}"
        echo -e "${CYAN}Deteniendo servidor anterior de forma automática para iniciar el nuevo...${NC}"
        kill "$LOCK_PID" 2>/dev/null || true
        sleep 2
        if kill -0 "$LOCK_PID" 2>/dev/null; then
             echo -e "${YELLOW}El proceso no respondió. Forzando detención (kill -9)...${NC}"
             kill -9 "$LOCK_PID" 2>/dev/null || true
             sleep 1
        fi
        echo -e "${GREEN}✓ Servidor anterior detenido con éxito.${NC}"
    fi
fi

# Iniciar sistemas
echo -e "\n${BOLD}🚀 Todo listo para iniciar el sistema.${NC}"

# Decidir acción según la opción de línea de comando o interactiva
if [ -n "$MODO" ]; then
    OPCION="$MODO"
else
    if [ -t 0 ]; then
        echo -e "Selecciona el modo de inicio:"
        echo -e "1) ${BOLD}Modo de Desarrollo (Recomendado)${NC} -> ejecuta ${PKG_MANAGER} run dev"
        echo -e "2) ${BOLD}Modo de Producción (Build + Start)${NC} -> compila y ejecuta en producción"
        echo -e "3) ${BOLD}Solo salir (Finalizar configuración)${NC}"
        read -t 15 -p "Ingresa tu opción [1]: " OPCION || OPCION="1"
    else
        OPCION="1"
    fi
fi

# Si la opción ingresada está vacía
if [ -z "$OPCION" ]; then
    OPCION="1"
fi

case $OPCION in
    1)
        echo -e "\n${GREEN}Iniciando servidor de desarrollo...${NC}"
        if [ "$PKG_MANAGER" = "yarn" ]; then
            yarn dev
        else
            npm run dev
        fi
        ;;
    2)
        echo -e "\n${GREEN}Compilando proyecto para producción...${NC}"
        if [ "$PKG_MANAGER" = "yarn" ]; then
            yarn build
            echo -e "\n${GREEN}Iniciando servidor de producción...${NC}"
            yarn start
        else
            npm run build
            echo -e "\n${GREEN}Iniciando servidor de producción...${NC}"
            npm run start
        fi
        ;;
    3)
        echo -e "\n${YELLOW}Listo. No se inició ningún servidor.${NC}"
        exit 0
        ;;
    *)
        echo -e "\n${RED}Opción inválida. Iniciando en modo desarrollo por defecto...${NC}"
        if [ "$PKG_MANAGER" = "yarn" ]; then
            yarn dev
        else
            npm run dev
        fi
        ;;
esac

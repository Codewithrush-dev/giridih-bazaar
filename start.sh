#!/usr/bin/env bash
# Giridih Bazaar — start script
# Dono apps (customer + seller) ko ek local server par chalata hai.
# Real-time sync ke liye dono apps ko SAME origin se kholina zaroori hai.

set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

PORT=3000

# Agar pehle se kuch chal raha hai to stop karo
if lsof -ti:$PORT >/dev/null 2>&1; then
  echo "Port $PORT busy hai. Purana process stop kar raha hu..."
  kill $(lsof -ti:$PORT) 2>/dev/null || true
  sleep 1
fi

# Python http.server chalao (background me)
echo "============================================"
echo "  🛒 Giridih Bazaar — Local Bazaar App"
echo "============================================"
echo ""
echo "Customer App: http://localhost:$PORT/customer.html"
echo "Seller  App:  http://localhost:$PORT/seller.html"
echo ""
echo "Demo ke liye:"
echo "  1. Browser me 2 tab kholo — ek me customer.html, dusre me seller.html"
echo "  2. Customer app se koi shop kholo, item add karo, order place karo"
echo "  3. Seller app me login karke wahi order accept karo"
echo "  4. Customer app me live status update dekho (bina refresh)"
echo ""
echo "Server band karne ke liye: Ctrl+C"
echo "============================================"
echo ""

exec python3 -m http.server $PORT --bind 0.0.0.0

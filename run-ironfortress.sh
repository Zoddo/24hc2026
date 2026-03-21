#!/bin/bash
# Lance le backend avec le champion IronFortress

cd "$(dirname "$0")/backend"

echo "🤖 Lancement du Backend avec IronFortress Champion..."
echo "   Stats: [9, 5, 3, 8] (HP=9, Attack=5, Speed=3, Radar=8)"
echo "   FSM: PATROLLING → HUNTING → KITING → RESOURCE_RUN → LAST_STAND"
echo ""

export CHAMPION_AI=ironfortress
npm run dev

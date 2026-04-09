/**
 * test-contract.js — Minimal Client Contract
 * =============================================
 *
 * This is a minimal HotPocket contract that would be supplied
 * by a client via their Commission Hook. When agents form a
 * cluster, this code gets loaded into consensus.
 *
 * For the proof of concept, it just:
 *   1. Echoes user inputs back with a round number
 *   2. Maintains a simple counter in consensus state
 *   3. Proves that 3 nodes are running the same code
 *
 * In production, this would be the client's actual dApp logic.
 */

'use strict';

const HotPocket = require('hotpocket-nodejs-contract');
const fs = require('fs');
const path = require('path');

const STATE_FILE = path.join(process.cwd(), 'counter.json');

// ============================================================
//  State Management
// ============================================================

function loadState() {
      try {
                if (fs.existsSync(STATE_FILE)) {
                              return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
                }
      } catch (_) {}
      return { counter: 0, messages: [] };
}

function saveState(state) {
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

// ============================================================
//  Contract Logic
// ============================================================

async function contract(ctx) {
      const state = loadState();

    // Increment counter each round
    state.counter++;

    // Get UNL size (number of consensus peers)
    const unlSize = ctx.unl.count();

    for (const user of ctx.users.list()) {
              for (const input of user.inputs) {
                            const raw = input.toString().trim();

                  if (raw === 'ping') {
                                    await user.send(JSON.stringify({
                                                          type: 'pong',
                                                          contract: 'test-contract',
                                                          round: ctx.lclSeqNo,
                                                          counter: state.counter,
                                                          unl_size: unlSize,
                                                          timestamp: new Date().toISOString()
                                    }));
                  } else if (raw === 'status') {
                                    await user.send(JSON.stringify({
                                                          type: 'status',
                                                          contract: 'test-contract',
                                                          round: ctx.lclSeqNo,
                                                          counter: state.counter,
                                                          unl_size: unlSize,
                                                          total_messages: state.messages.length,
                                                          timestamp: new Date().toISOString()
                                    }));
                  } else {
                                    // Echo with metadata
                                state.messages.push({
                                                      from: user.publicKey.substring(0, 8) + '...',
                                                      text: raw,
                                                      round: ctx.lclSeqNo
                                });

                                await user.send(JSON.stringify({
                                                      type: 'echo',
                                                      original: raw,
                                                      round: ctx.lclSeqNo,
                                                      counter: state.counter,
                                                      unl_size: unlSize,
                                                      message_number: state.messages.length,
                                                      timestamp: new Date().toISOString()
                                }));
                  }
              }
    }

    saveState(state);
}

// ============================================================
//  HotPocket Init
// ============================================================

const hpc = new HotPocket.Contract();
hpc.init(contract);

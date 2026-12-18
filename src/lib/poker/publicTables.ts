// Open "public" home-game tables: one No-Limit Hold'em and one Pot-Limit Omaha
// table that anyone signed in can join. Server-only (service role).
import { createAdminClient } from '@/lib/supabase-admin'
import { GameType, initialState, TableConfig } from './engine'
import { newCode } from './server'

export const PUBLIC_GAMES: GameType[] = ['holdem', 'omaha']

export function publicConfig(game: GameType): TableConfig {
  return {
    smallBlind: 5,
    bigBlind: 10,
    startingStack: 1000,
    maxSeats: 6,
    turnSeconds: 30,
    mode: 'cash',
    game,
    public: true,
  }
}

export type PublicTableSummary = {
  code: string
  game: GameType
  smallBlind: number
  bigBlind: number
  maxSeats: number
  players: number
  playing: boolean
}

type Row = { id: string; code: string; config: TableConfig; state: { seats?: unknown[]; phase?: string }; created_at: string }

/**
 * The open tables, oldest first per game. Missing ones are created (hosted by
 * the site admin, who can moderate them: kick, pause, settings).
 */
export async function getPublicTables(): Promise<PublicTableSummary[]> {
  const admin = createAdminClient()
  const load = async () => {
    const { data, error } = await admin
      .from('poker_tables')
      .select('id, code, config, state, created_at')
      .eq('closed', false)
      .eq('config->>public', 'true')
      .order('created_at', { ascending: true })
    if (error) throw error
    return (data ?? []) as Row[]
  }

  let rows = await load()
  const missing = PUBLIC_GAMES.filter(g => !rows.some(r => (r.config.game ?? 'holdem') === g))
  if (missing.length > 0) {
    const { data: host } = await admin
      .from('profiles').select('id').eq('is_admin', true)
      .order('created_at', { ascending: true }).limit(1).maybeSingle()
    if (host?.id) {
      for (const game of missing) {
        const cfg = publicConfig(game)
        const { data: row, error } = await admin
          .from('poker_tables')
          .insert({
            code: newCode(),
            name: game === 'omaha' ? 'Public PLO' : "Public NL Hold'em",
            host_id: host.id,
            config: cfg,
            state: initialState(cfg),
            player_ids: [host.id],
          })
          .select('id')
          .single()
        if (error) { console.error('[home-games] public table create failed:', error.message); continue }
        await admin.from('poker_table_secrets').insert({ table_id: row.id })
      }
      rows = await load()
    }
  }

  // two requests racing may both create a table: the oldest one per game wins
  const seen = new Set<GameType>()
  const out: PublicTableSummary[] = []
  for (const r of rows) {
    const game = r.config.game ?? 'holdem'
    if (seen.has(game)) continue
    seen.add(game)
    out.push({
      code: r.code,
      game,
      smallBlind: r.config.smallBlind,
      bigBlind: r.config.bigBlind,
      maxSeats: r.config.maxSeats,
      players: (r.state?.seats ?? []).filter(Boolean).length,
      playing: r.state?.phase === 'playing',
    })
  }
  return out.sort((a, b) => PUBLIC_GAMES.indexOf(a.game) - PUBLIC_GAMES.indexOf(b.game))
}

import { defineRelations } from "drizzle-orm";
import * as schema from "./schema";

export const relations = defineRelations(schema, (r) => ({
  users: {
    games: r.many.games({ from: r.users.id, to: r.games.userId }),
    friends: r.many.users({
      from: r.users.id.through(r.friends.userId),
      to: r.users.id.through(r.friends.friendId),
    }),
  },
  games: {
    user: r.one.users({ from: r.games.userId, to: r.users.id }),
    ships: r.many.ships({ from: r.games.id, to: r.ships.gameId }),
    moves: r.many.moves({ from: r.games.id, to: r.moves.gameId }),
  },
}));

import { GameMode } from "./game-mode";
import { MatchMaker } from "./match-maker/match-maker";
import { RemoteMatchMaker } from "./match-maker/remote-match-maker";

// The normal run: saved, counted, against the players' boards the server hands out.
export class StandardMode extends GameMode {
	matchMaker(): MatchMaker {
		return new RemoteMatchMaker();
	}
}

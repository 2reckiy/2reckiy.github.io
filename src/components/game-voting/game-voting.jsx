import { useCallback } from "react";
import classNames from "classnames";
import { Heart } from "lucide-react";
import * as styles from "./game-voting.module.css";

export const GameVoting = ({ gameId, version, voted, votesCount, onVote, compact = false }) => {
  const handleVote = useCallback(() => {
    onVote(gameId, version);
  }, [onVote, gameId, version]);

  return (
    <div onClick={handleVote} className={classNames(styles.button, { [styles.compact]: compact })}>
      <div className={styles.content}>
        <Heart size={16} fill={voted ? "currentColor" : "none"} />
        <span className={styles.votesCount}>
          <strong>{votesCount}</strong>
        </span>
      </div>
    </div>
  );
};

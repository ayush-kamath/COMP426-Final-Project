export function PlayerAvatar({
  username,
  avatarUrl,
}: {
  username: string;
  avatarUrl?: string | null;
}) {
  return (
    <span
      className="player-avatar"
      aria-hidden="true"
      style={
        avatarUrl
          ? { backgroundImage: `url(${JSON.stringify(avatarUrl)})` }
          : undefined
      }
    >
      {!avatarUrl && username.slice(0, 2).toUpperCase()}
    </span>
  );
}

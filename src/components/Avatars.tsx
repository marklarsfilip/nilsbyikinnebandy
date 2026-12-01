import { createSignal, Show } from "solid-js";
import { initials, playerPhoto, teamLogo } from "../lib/images";

export function TeamLogo(props: { src?: string }) {
  const src = () => teamLogo(props.src);
  return (
    <Show when={src()} fallback={<span class="team-logo team-logo-empty" aria-hidden="true" />}>
      {(url) => <img class="team-logo" src={url()} alt="" width="28" height="28" loading="lazy" decoding="async" />}
    </Show>
  );
}

export function PlayerAvatar(props: { name: string; src?: string }) {
  const [failed, setFailed] = createSignal(false);
  const photo = () => (failed() ? undefined : playerPhoto(props.src));
  return (
    <Show when={photo()} fallback={<span class="player-avatar player-initials" aria-hidden="true">{initials(props.name)}</span>}>
      {(url) => <img class="player-avatar" src={url()} alt="" width="36" height="36" loading="lazy" decoding="async" onError={() => setFailed(true)} />}
    </Show>
  );
}

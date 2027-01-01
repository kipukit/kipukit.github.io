const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const all = (query) => [...document.querySelectorAll(query)];

const isStopped = (video) => video.nextElementSibling.classList.contains("stopped");
const play = (video) => video.play().catch(() => {});
const setStopped = (video, stopped) => {
  const button = video.nextElementSibling;
  button.classList.toggle("stopped", stopped);
  button.setAttribute("aria-label", stopped ? button.dataset.play : button.dataset.pause);
};

const visible = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting && !isStopped(target)) play(target);
    else target.pause();
  }
}, { threshold: 0.3 });

for (const video of all("video[data-clip]")) {
  const button = video.nextElementSibling;
  setStopped(video, still);
  button.hidden = false;
  button.addEventListener("click", () => {
    setStopped(video, !isStopped(video));
    if (isStopped(video)) video.pause();
    else play(video);
  });
  visible.observe(video);
}

const press = (button) => {
  for (const other of button.parentElement.children) other.setAttribute("aria-pressed", String(other === button));
};

for (const button of all("[data-show]")) {
  button.addEventListener("click", () => {
    const video = document.getElementById("battle-clip");
    press(button);
    video.poster = `/art/home/${button.dataset.show}.webp`;
    video.src = `/art/home/${button.dataset.show}.mp4`;
    video.setAttribute("aria-label", button.dataset.label);
    if (!isStopped(video)) play(video);
  });
}

for (const button of all("[data-pack]")) {
  button.addEventListener("click", () => {
    const swap = document.querySelector("[data-swap]");
    const on = button.dataset.pack === "on";
    press(button);
    swap.classList.toggle("on", on);
    swap.firstElementChild.setAttribute("aria-hidden", String(on));
    swap.lastElementChild.setAttribute("aria-hidden", String(!on));
  });
}

const dialog = document.querySelector("[data-video-dialog]");
if (dialog) {
  const player = dialog.querySelector("[data-player]");
  const link = document.querySelector("a[data-video]");
  const url = new URL(link.href);
  const id = url.searchParams.get("v") ?? url.pathname.split("/").filter(Boolean).pop();
  url.searchParams.delete("v");
  url.searchParams.set("autoplay", "1");
  for (const opener of all("a[data-video]")) {
    opener.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const frame = document.createElement("iframe");
      frame.src = `https://www.youtube-nocookie.com/embed/${id}?${url.searchParams}`;
      frame.title = player.dataset.title;
      frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
      player.replaceChildren(frame);
      dialog.showModal();
    });
  }
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => player.replaceChildren());
}

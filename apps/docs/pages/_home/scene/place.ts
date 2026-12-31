/** Where the reader is: the part of the page near the top, and how far off it is. */
export interface Place {
  mark: HTMLElement;
  top: number;
}

export const findPlace = (): Place | undefined => {
  let place: Place | undefined;
  for (const mark of document.querySelectorAll<HTMLElement>(
    "[data-beat], .details h2",
  )) {
    const { top } = mark.getBoundingClientRect();
    if (top > innerHeight * 0.4) break;
    place = { mark, top };
  }
  return place;
};

/** The scroll position at which a beat is at rest while the scene is on. */
export const restingAt = (story: HTMLElement, beat: number) => {
  const { offsetHeight = 0 } =
    story.querySelector<HTMLElement>("[data-beat]") ?? {};
  return scrollY + story.getBoundingClientRect().top + beat * offsetHeight;
};

/** Goes back to a place after the page around it has changed height. */
export const returnTo = ({ mark, top }: Place) => {
  const story = mark.closest<HTMLElement>("[data-story]");
  let to = scrollY + mark.getBoundingClientRect().top;
  if (!story) to -= top;
  else if (story.dataset.scene) {
    to = restingAt(
      story,
      [...story.querySelectorAll("[data-beat]")].indexOf(mark),
    );
  } else if (story.querySelector("[data-beat]") === mark) to = 0;
  else to -= 32;
  scrollTo({ top: to, behavior: "instant" });
};

import { render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { userEvent } from "vitest/browser";
import { InView } from "../InView";
import { defaultFallbackInView } from "../observe";
import { intersectionMockInstance, mockAllIsIntersecting } from "../test-utils";

test("Should render <InView /> intersecting", () => {
  const callback = vi.fn();
  render(
    <InView onChange={callback}>
      {({ inView, ref }) => <div ref={ref}>{inView.toString()}</div>}
    </InView>,
  );

  mockAllIsIntersecting(false);
  expect(callback).not.toHaveBeenCalled();

  mockAllIsIntersecting(true);
  expect(callback).toHaveBeenLastCalledWith(
    true,
    expect.objectContaining({ isIntersecting: true }),
  );

  mockAllIsIntersecting(false);
  expect(callback).toHaveBeenLastCalledWith(
    false,
    expect.objectContaining({ isIntersecting: false }),
  );
});

test("should render plain children", () => {
  render(<InView>inner</InView>);
  screen.getByText("inner");
});

test("should render as element", () => {
  const { container } = render(<InView as="span">inner</InView>);
  const tagName = container.children[0].tagName.toLowerCase();
  expect(tagName).toBe("span");
});

test("should render with className", () => {
  const { container } = render(<InView className="inner-class">inner</InView>);
  expect(container.children[0].className).toBe("inner-class");
});

test("Should respect skip", () => {
  const cb = vi.fn();
  render(
    <InView skip onChange={cb}>
      inner
    </InView>,
  );
  mockAllIsIntersecting(true);

  expect(cb).not.toHaveBeenCalled();
});

test("Should handle initialInView", () => {
  const cb = vi.fn();
  render(
    <InView initialInView onChange={cb}>
      {({ inView }) => <span>InView: {inView.toString()}</span>}
    </InView>,
  );
  screen.getByText("InView: true");
});

test("Should unobserve old node", () => {
  const { rerender } = render(
    <InView>
      {({ inView, ref }) => (
        <div key="1" ref={ref}>
          Inview: {inView.toString()}
        </div>
      )}
    </InView>,
  );
  rerender(
    <InView>
      {({ inView, ref }) => (
        <div key="2" ref={ref}>
          Inview: {inView.toString()}
        </div>
      )}
    </InView>,
  );
  mockAllIsIntersecting(true);
});

test("Should ensure node exists before observing and unobserving", () => {
  const { unmount } = render(<InView>{() => null}</InView>);
  unmount();
});

test("Should recreate observer when threshold change", () => {
  const { container, rerender } = render(<InView>Inner</InView>);
  mockAllIsIntersecting(true);
  const instance = intersectionMockInstance(container.children[0]);
  vi.spyOn(instance, "unobserve");

  rerender(<InView threshold={0.5}>Inner</InView>);
  expect(instance.unobserve).toHaveBeenCalled();
});

test("Should recreate observer when root change", () => {
  const { container, rerender } = render(<InView>Inner</InView>);
  mockAllIsIntersecting(true);
  const instance = intersectionMockInstance(container.children[0]);
  vi.spyOn(instance, "unobserve");

  const root = document.createElement("div");
  rerender(<InView root={root}>Inner</InView>);
  expect(instance.unobserve).toHaveBeenCalled();
});

test("Should recreate observer when rootMargin change", () => {
  const { container, rerender } = render(<InView>Inner</InView>);
  mockAllIsIntersecting(true);
  const instance = intersectionMockInstance(container.children[0]);
  vi.spyOn(instance, "unobserve");

  rerender(<InView rootMargin="10px">Inner</InView>);
  expect(instance.unobserve).toHaveBeenCalled();
});

test("Should recreate observer when scrollMargin change", () => {
  const { container, rerender } = render(<InView>Inner</InView>);
  mockAllIsIntersecting(true);
  const instance = intersectionMockInstance(container.children[0]);
  vi.spyOn(instance, "unobserve");

  rerender(<InView scrollMargin="10px">Inner</InView>);
  expect(instance.unobserve).toHaveBeenCalled();
});

test("Should unobserve when triggerOnce comes into view", () => {
  const { container } = render(<InView triggerOnce>Inner</InView>);
  mockAllIsIntersecting(false);
  const instance = intersectionMockInstance(container.children[0]);
  vi.spyOn(instance, "unobserve");
  mockAllIsIntersecting(true);

  expect(instance.unobserve).toHaveBeenCalled();
});

test("Should resume observing when triggerOnce is disabled while in view", () => {
  const callback = vi.fn();
  const { container, rerender } = render(
    <InView triggerOnce onChange={callback}>
      Inner
    </InView>,
  );
  const element = container.children[0];
  const initialObserver = intersectionMockInstance(element);
  vi.spyOn(initialObserver, "unobserve");

  mockAllIsIntersecting(true);
  expect(callback).toHaveBeenCalledTimes(1);
  expect(callback).toHaveBeenNthCalledWith(
    1,
    true,
    expect.objectContaining({ isIntersecting: true }),
  );
  expect(initialObserver.unobserve).toHaveBeenCalledWith(element);

  callback.mockClear();
  rerender(
    <InView triggerOnce={false} onChange={callback}>
      Inner
    </InView>,
  );
  const resumedObserver = intersectionMockInstance(element);
  expect(resumedObserver).not.toBe(initialObserver);

  // A fresh observer reports the element's current state.
  mockAllIsIntersecting(true);
  expect(callback).toHaveBeenNthCalledWith(
    1,
    true,
    expect.objectContaining({ isIntersecting: true }),
  );

  mockAllIsIntersecting(false);
  expect(callback).toHaveBeenNthCalledWith(
    2,
    false,
    expect.objectContaining({ isIntersecting: false }),
  );

  mockAllIsIntersecting(true);
  expect(callback).toHaveBeenNthCalledWith(
    3,
    true,
    expect.objectContaining({ isIntersecting: true }),
  );
  expect(callback).toHaveBeenCalledTimes(3);
});

test("Should stop observing when triggerOnce is enabled while in view", () => {
  const callback = vi.fn();
  const { container, rerender } = render(
    <InView triggerOnce={false} onChange={callback}>
      Inner
    </InView>,
  );
  const element = container.children[0];
  const initialObserver = intersectionMockInstance(element);
  vi.spyOn(initialObserver, "unobserve");

  mockAllIsIntersecting(true);
  expect(callback).toHaveBeenCalledTimes(1);
  expect(callback).toHaveBeenNthCalledWith(
    1,
    true,
    expect.objectContaining({ isIntersecting: true }),
  );

  callback.mockClear();
  rerender(
    <InView triggerOnce onChange={callback}>
      Inner
    </InView>,
  );
  expect(initialObserver.unobserve).toHaveBeenCalledWith(element);

  const triggerOnceObserver = intersectionMockInstance(element);
  expect(triggerOnceObserver).not.toBe(initialObserver);
  vi.spyOn(triggerOnceObserver, "unobserve");

  // A fresh observer reports the element's current state before triggerOnce stops it.
  mockAllIsIntersecting(true);
  expect(callback).toHaveBeenCalledTimes(1);
  expect(callback).toHaveBeenNthCalledWith(
    1,
    true,
    expect.objectContaining({ isIntersecting: true }),
  );
  expect(triggerOnceObserver.unobserve).toHaveBeenCalledWith(element);

  mockAllIsIntersecting(false);
  mockAllIsIntersecting(true);
  expect(callback).toHaveBeenCalledTimes(1);
});

test("Should unobserve when unmounted", () => {
  const { container, unmount } = render(<InView triggerOnce>Inner</InView>);
  const instance = intersectionMockInstance(container.children[0]);

  vi.spyOn(instance, "unobserve");

  unmount();

  expect(instance.unobserve).toHaveBeenCalled();
});

test("plain children should not catch bubbling onChange event", async () => {
  const onChange = vi.fn();
  const { getByLabelText } = render(
    <InView onChange={onChange}>
      <label>
        <input name="field" />
        input
      </label>
    </InView>,
  );
  const input = getByLabelText("input");
  await userEvent.type(input, "changed value");
  expect(onChange).not.toHaveBeenCalled();
});

test.each([false, true])(
  "should trigger fallback once per element with StrictMode=%s",
  (strict) => {
    vi.stubGlobal("IntersectionObserver", undefined);
    try {
      const callback = vi.fn();
      const view = (as: "div" | "span") => {
        const child = (
          <InView as={as} triggerOnce fallbackInView onChange={callback}>
            content
          </InView>
        );
        return strict ? <StrictMode>{child}</StrictMode> : child;
      };
      const { rerender, unmount } = render(view("div"));
      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ target: screen.getByText("content") }),
      );

      rerender(view("span"));
      expect(callback).toHaveBeenCalledTimes(2);
      unmount();
      render(view("span"));
      expect(callback).toHaveBeenCalledTimes(3);
    } finally {
      vi.unstubAllGlobals();
    }
  },
);

test("should trigger the global fallback again after skip or triggerOnce is turned off", () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  defaultFallbackInView(true);
  try {
    const callback = vi.fn();
    const view = (skip: boolean, triggerOnce = true) => (
      <InView triggerOnce={triggerOnce} skip={skip} onChange={callback}>
        {({ inView, ref }) => <div ref={ref}>{String(inView)}</div>}
      </InView>
    );
    const { rerender } = render(view(true));
    expect(callback).not.toHaveBeenCalled();
    rerender(view(false));
    screen.getByText("true");
    expect(callback).toHaveBeenCalledTimes(1);
    rerender(view(true));
    expect(callback).toHaveBeenCalledTimes(1);
    rerender(view(false));
    expect(callback).toHaveBeenCalledTimes(2);
    rerender(view(false, false));
    expect(callback).toHaveBeenCalledTimes(3);
  } finally {
    defaultFallbackInView(undefined);
    vi.unstubAllGlobals();
  }
});

test("should trigger fallback when the ref moves, but not when an option changes", () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  try {
    const callback = vi.fn();
    const view = (active: string, threshold: number) => (
      <InView
        triggerOnce
        fallbackInView
        threshold={threshold}
        onChange={callback}
      >
        {({ ref }) =>
          ["a", "b"].map((id) => (
            <div key={id} ref={id === active ? ref : undefined}>
              {id}
            </div>
          ))
        }
      </InView>
    );
    const { rerender } = render(view("a", 0));
    rerender(view("a", 0.5));
    expect(callback).toHaveBeenCalledTimes(1);
    rerender(view("b", 0.5));
    expect(callback).toHaveBeenCalledTimes(2);
    rerender(view("a", 0.5));
    expect(callback).toHaveBeenCalledTimes(3);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("should render with fallback", () => {
  const cb = vi.fn();
  // @ts-expect-error
  window.IntersectionObserver = undefined;
  render(
    <InView fallbackInView={true} onChange={cb}>
      Inner
    </InView>,
  );
  expect(cb).toHaveBeenLastCalledWith(
    true,
    expect.objectContaining({ isIntersecting: true }),
  );

  render(
    <InView fallbackInView={false} onChange={cb}>
      Inner
    </InView>,
  );
  expect(cb).toHaveBeenLastCalledWith(
    false,
    expect.objectContaining({ isIntersecting: false }),
  );

  expect(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<InView onChange={cb}>Inner</InView>);
    // @ts-expect-error
    console.error.mockRestore();
  }).toThrow();
});

test("should render with global fallback", () => {
  const cb = vi.fn();
  // @ts-expect-error
  window.IntersectionObserver = undefined;
  defaultFallbackInView(true);
  render(<InView onChange={cb}>Inner</InView>);
  expect(cb).toHaveBeenLastCalledWith(
    true,
    expect.objectContaining({ isIntersecting: true }),
  );

  defaultFallbackInView(false);
  render(<InView onChange={cb}>Inner</InView>);
  expect(cb).toHaveBeenLastCalledWith(
    false,
    expect.objectContaining({ isIntersecting: false }),
  );

  defaultFallbackInView(undefined);
  expect(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<InView onChange={cb}>Inner</InView>);
    // @ts-expect-error
    console.error.mockRestore();
  }).toThrow();
});

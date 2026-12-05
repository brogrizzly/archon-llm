import { createElement, type ReactNode } from "react";

function mathNode(tag: string, ...children: ReactNode[]) {
  return createElement(tag, null, ...children);
}

function deltaCoordinate(axis: string) {
  return mathNode("mrow", mathNode("mi", "Δ"), mathNode("mi", axis));
}

function scaleUnit(axis: string) {
  return axis === "m"
    ? mathNode("mi", "m")
    : mathNode("msub", mathNode("mi", "u"), mathNode("mi", axis));
}

function squareRatio(axis: string, unitAxis: string) {
  return mathNode(
    "msup",
    mathNode(
      "mrow",
      mathNode("mo", "("),
      mathNode(
        "mfrac",
        deltaCoordinate(axis),
        mathNode("mrow", mathNode("mn", "1"), scaleUnit(unitAxis)),
      ),
      mathNode("mo", ")"),
    ),
    mathNode("mn", "2"),
  );
}

/** Native MathML, with an explicit translated label for speech support. */
export function FixtureEquation({ description }: { description: string }) {
  const terms = [
    squareRatio("x", "m"),
    squareRatio("y", "m"),
    squareRatio("t", "t"),
    squareRatio("d", "d"),
    squareRatio("a", "a"),
    squareRatio("e", "e"),
  ];
  const sum = terms.flatMap((term, index) =>
    index === 0 ? [term] : [mathNode("mo", "+"), term],
  );
  return createElement(
    "math",
    {
      display: "block",
      role: "math",
      "aria-label": description,
      className: "min-w-max",
      style: { fontSize: "1.25em" },
    },
    mathNode(
      "mrow",
      mathNode("msub", mathNode("mi", "D"), mathNode("mtext", "fixture")),
      mathNode("mo", "="),
      mathNode("msqrt", mathNode("mrow", ...sum)),
    ),
  );
}

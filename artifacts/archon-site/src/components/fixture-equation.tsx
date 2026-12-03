import { createElement, type ReactNode } from "react";

function mathNode(tag: string, ...children: ReactNode[]) {
  return createElement(tag, null, ...children);
}

function squareRatio(numerator: string, unit: string) {
  return mathNode(
    "msup",
    mathNode(
      "mrow",
      mathNode("mo", "("),
      mathNode(
        "mfrac",
        mathNode(numerator === "0" ? "mn" : "mi", numerator),
        mathNode("mrow", mathNode("mn", "1"), unit ? mathNode("mi", unit) : null),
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
    ...Array.from({ length: 4 }, () => squareRatio("0", "")),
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
      className: "min-w-max text-xl",
    },
    mathNode(
      "mrow",
      mathNode("msub", mathNode("mi", "D"), mathNode("mtext", "fixture")),
      mathNode("mo", "="),
      mathNode("msqrt", mathNode("mrow", ...sum)),
    ),
  );
}

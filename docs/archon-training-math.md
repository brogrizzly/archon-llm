# Training math: gradients and weight updates

This note explains standard backpropagation and optimizer equations in plain
language. It is educational material, not a claim that one optimizer always
works best or that a lower training loss proves useful language ability.

## 1. Backpropagation follows the chain rule

In the forward pass, a network calculates intermediate values and produces an
output; a loss function compares that output with its target. In the backward
pass, it starts with the loss and applies the chain rule through those
operations to find how each parameter affected that loss. If one value feeds
multiple later operations, their gradient contributions are added.

For a single illustrative sigmoid unit:

```text
z = w x + b
a = σ(z) = 1 / (1 + exp(-z))
```

Here `x` is the input, `w` the weight, `b` the bias, `z` the pre-activation,
`a` the sigmoid output, and `L` a scalar loss. For this sigmoid,
`da/dz = a(1-a)`; also `dz/dw = x`. Therefore:

```text
∂L/∂w = (∂L/∂a) × a(1-a) × x
```

The equation is for this sigmoid example; a different activation has a
different local derivative. In a real network, automatic differentiation
applies the same chain rule to the operations in its computational graph.

### Small numerical example

Let `x=2`, `w=0`, `b=0`, and use binary cross-entropy with target `y=1`:

```text
z = 0
a = 0.5
L = -ln(a) = ln(2)
∂L/∂a = -1/a = -2
∂a/∂z = a(1-a) = 0.25
∂z/∂w = x = 2
∂L/∂w = (-2) × 0.25 × 2 = -1
```

With a plain SGD learning rate `η=0.1`, the next weight is
`w_new = 0 - 0.1 × (-1) = 0.1`. In this toy case the prediction moves toward
the target. These are dimensionless teaching values, not Archon model
measurements.

## 2. Matrix gradients depend on the layout convention

The following convention stores each batch example as a **column**:

```text
W: d_out × d_in
X: d_in × batch
D = W X: d_out × batch
G = ∂L/∂D: d_out × batch
∂L/∂W = G Xᵀ: d_out × d_in
∂L/∂X = Wᵀ G: d_in × batch
```

The shapes make the products checkable. Code that stores examples as rows
usually writes the forward pass differently and must use corresponding
transposed gradient formulas; do not copy these expressions without matching
the code's convention.

## 3. Optimizers turn gradients into parameter updates

Let `θ` be the parameter vector and
`g_t = ∇θ J(θ_(t-1))` the gradient of objective `J` at step `t`.
`η` and `α` are positive learning-rate settings. Gradients have units of loss
per parameter unit; optimizer settings and numerical details depend on the
chosen parameterization and implementation.

### Stochastic gradient descent (SGD)

```text
θ_t = θ_(t-1) - η g_t
```

The rule takes a step opposite the current gradient. A large or noisy step can
increase the loss; subtracting a gradient does not guarantee every minibatch
update will improve the next measured value.

### Momentum

One common convention keeps a velocity `u_t`:

```text
u_t = γ u_(t-1) + η g_t
θ_t = θ_(t-1) - u_t
```

`γ` controls how much of the previous velocity remains. Other references scale
the velocity differently and put `η` in the parameter update instead; the two
forms are equivalent only when their definitions are adjusted consistently.

### RMSProp

One common form tracks an element-wise moving average `s_t` of squared
gradients:

```text
s_t = ρ s_(t-1) + (1-ρ) (g_t ⊙ g_t)
θ_t = θ_(t-1) - η g_t / (sqrt(s_t) + ε)
```

`⊙` means element-wise multiplication, `ρ` is a decay setting, and `ε` is a
small stabilizer. Some implementations place `ε` inside the square root; the
precise formula must match the implementation being discussed.

### Adam

Adam tracks element-wise first and second gradient moments, then corrects their
initial bias:

```text
m_t = β₁ m_(t-1) + (1-β₁) g_t
v_t = β₂ v_(t-1) + (1-β₂) (g_t ⊙ g_t)
m̂_t = m_t / (1-β₁^t)
v̂_t = v_t / (1-β₂^t)
θ_t = θ_(t-1) - α m̂_t / (sqrt(v̂_t) + ε)
```

`m_t` and `v_t` are running moment estimates, `β₁` and `β₂` are decay
settings, and `ε` stabilizes the denominator. This is a standard Adam form;
implementations and variants may differ in details.

The ratio `m̂_t / sqrt(v̂_t)` is an adaptive, coordinate-wise update term; it
is **not literally a signal-to-noise ratio**. Adam does not universally shrink
updates near an optimum, and scale-invariance claims depend on the formulation
and assumptions, including the effect of `ε`.

## 4. What the current Archon pilot does

The checked-in training code uses mean next-token cross-entropy and
`torch.optim.AdamW` (`archon/train.py`; summarized in the
[model card](model-card.md)). The SGD and Adam equations above explain common
ideas; the vanilla Adam equation is not a substitute for the pilot's AdamW
implementation or its configured weight-decay behavior.

A gradient describes a local change in the chosen loss. It does not certify
that an answer is true, that the model generalizes, or that inference is
energy-efficient. Those require separate measurements and tests.

## Sources

The references below support the general chain-rule, matrix-gradient, and
optimizer explanations; none is a source of Archon's training data.

- [Stanford CS231n backpropagation notes](https://cs231n.github.io/optimization-2/)
- [Michael Nielsen, chapter 2](https://eng.libretexts.org/Bookshelves/Computer_Science/Applied_Programming/Neural_Networks_and_Deep_Learning_(Nielsen)/02%3A_How_the_Backpropagation_Algorithm_Works)
- [Sebastian Ruder, optimizer survey](https://doi.org/10.48550/arXiv.1609.04747)
- [Kingma and Ba, Adam](https://doi.org/10.48550/arXiv.1412.6980)
- [Archon training implementation](../archon/train.py)
- [Archon Works Cited](works-cited.md)

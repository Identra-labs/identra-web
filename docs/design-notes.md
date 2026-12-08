# Identra design notes

## Palette

| Name | Value | Role |
| --- | --- | --- |
| Paper | `#f5f7fa` | Light canvas |
| Ink | `#16243b` | Light text and dark canvas |
| Ledger blue | `#244b83` | Light actions, active navigation and focus |
| Ice | `#afcefc` | Dark actions and focus |
| Slate | `#4a5d76` | Light secondary text and rules |
| Clay | `#8b3d36` | Light error text |

Use system sans-serif for reading and controls. Use system monospace for JSON and addresses. Both work with the existing content policy.

## Layout

The Verify page starts with a short instruction. On wide screens the input and the verdict sit side by side, with their first headings on the same baseline. At narrow widths the verdict follows the input. The builder and explainer use a single reading column. Split controls from content with spacing and thin rules. Keep prose under 76 characters per line.

Desktop

```text
Identra / Testnet                        Verify  Build presentation  How it works
-----------------------------------------------------------------------
Verify a presentation
Check the claims and credential status on Stellar Testnet.

Presentation JSON                 Verification results
+--------------------------+      -------------------------------------
|                          |      Claims match            2 of 2
|                          |      Credential status       Valid
+--------------------------+      -------------------------------------
Upload a JSON file                Overall verdict
Verify presentation  Load demo    Accepted
                                  The presenter may not be the subject.

                                  Claims shown / Credential record
```

Mobile

```text
Identra / Testnet
Verify  Build presentation
How it works
-----------------------------
Verify a presentation
Check the claims and status.

Presentation JSON
+---------------------------+
|                           |
+---------------------------+
Upload a JSON file
Verify presentation
Load demo

Verification results
-----------------------------
Claims match          2 of 2
Credential status     Valid
-----------------------------
Overall verdict
Accepted
The presenter may not be
the subject.

Claims shown
Credential record
```

Align headings, labels and body copy at the left edge. Align the short result values to the right while letting them wrap. Keep footnotes and addresses on the content grid. Use a single spacing scale, visible keyboard outlines and the system light or dark preference.

## Memorable element

The verdict reads like a small record. The matching claims and credential status each get a row, followed by the largest text on the page for the acceptance decision. Put the sentence about presenter identity next to that decision. State the result in words so color is optional. Use no motion.

## Plan critique

I removed the original idea of three matching result tiles. They made each fact look interchangeable, and their outlines would have competed with the form. Two ruled rows and one larger verdict express how the facts relate. I also replaced a colored hero panel with a plain heading so the verdict owns the strongest visual emphasis. Existing interactive labels with explicit test expectations will retain their wording. Supporting text can explain what each action does.

## Screenshot review

I reviewed all three pages at 360, 768 and 1280 pixels, plus Verify in dark mode. The input took up too much of the first mobile screen, so I shortened its default height while keeping vertical resize. On desktop, the replay warning sat below both columns, far from the verdict. I moved it into the results. I removed the decorative bottom rule from the verdict and kept the rule that separates it from the two facts.

The captured verdict uses the recorded public testnet demo response. The builder uses the published demo claims.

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

## Round 2

Use five colors. Paper `#f4f1e8` and Harbor `#17304a` trade canvas and ink roles between light and dark. Kelp `#17634e` means Accepted, Cinnabar `#a33142` means Rejected, and Bronze `#72501c` means Unknown or Awaiting. Against Paper their text contrast ratios are 6.34, 6.05 and 6.46 to 1. In dark mode, mix each state color with 72% Paper in sRGB. Against Harbor the resulting ratios are 7.75, 7.63 and 7.83 to 1. Harbor and Paper are 11.93 to 1. Text and icons carry the state together.

Use Manrope Variable (OFL 1.1) for the wordmark, headings, controls and prose. Keep system monospace for JSON and cryptographic values. Ship one self-hosted Latin subset under 150 KB, with the original license. Use 13px for technical labels, 16px for body, 20px for sections, 32–48px for page titles and 28–44px for the verdict. Use a 4px spacing unit and align section headings and controls on their column edges.

### Verify

```text
360                        1280
[mark] Identra [Testnet]    [mark] Identra [Testnet]           Verify Build How
Verify   Build   How      Check a credential
Check a credential        -----------------------------------------------
[Paste JSON          ]    Paste or choose a file    | Accepted [check]
[Choose JSON file    ]    [JSON                   ]  | Claims match    2 of 2
[Check credential    ]    [Check credential       ]  | Status           Valid
[Try the demo        ]    [Try the demo           ]  | Identity limitation
[Awaiting / Verdict  ]                               | Claim → Steps → Roots
[Claim / Steps / Roots]                              |       match / break
```

### Build

```text
360                        1280
Build a presentation      Build a presentation
[Original claims     ]    Original claims            | Presentation preview
[Read claims         ]    [JSON                    ]  | Revealed claims
[Choose claims       ]    [Choose claims           ]  | Private [redacted]
[Create presentation ]    [Create presentation     ]  | [JSON output         ]
[Preview / redactions]                               | [Copy] [Download]
[Copy] [Download]
```

### How it works

```text
360                        1280
How it works              How it works
Issuer                    Issuer -- Credential --> Holder
 | Credential               |                         |
Holder                    Fingerprint              Presentation
 | Presentation             |                         |
Verifier                  Stellar <-- Record ------ Verifier
 | Check record
Stellar
```

The memorable element is one evidence chain per revealed claim. Show the supplied sibling hashes in order, the recomputed root and the root read from Stellar. A failed proof identifies the first comparison that can establish a mismatch. Individual siblings carry no independent expected hash, so the display cannot identify which earlier input was altered. Any diagnostic calculation must stay outside the acceptance decision.

I replaced the initial idea of equal summary cards with a single verdict and ordered evidence rails. Cards made private inputs, network facts and acceptance look equivalent. I also removed the proposed number labels from the three pages. The diagram uses labeled connections because the route of the fingerprint, presentation and record matters more than the order of the headings. Animate only the verdict appearing, and honor reduced motion.

### Screenshot review

The first review showed that expanded proof rows pushed the root comparison down at 360px. The final layout shows both roots immediately and lets each claim expand its ordered proof steps. On desktop the input stays available while reviewing a long result. I removed the tinted fill from the diagram nodes so the connectors carry the visual weight.

The 15 captures use the public recorded demo for acceptance, the same presentation with one claim changed for rejection, and a simulated Unknown contract response for the unknown state. The local OFL font subset is 23,480 bytes.

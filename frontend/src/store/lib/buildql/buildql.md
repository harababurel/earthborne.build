# BuildQL

This document defines the query language used on earthborne.build.

## Filters vs. queries

BuildQL is more flexible than the sidebar filter UI, so queries are not reflected in the sidebar controls. Rather, the two act as separate layers for narrowing a card list.

Filters and queries are not mutually exclusive. BuildQL queries apply **after** the sidebar filters, meaning they evaluate only the cards that pass the active filters.

Example: If the filters are set to only show Ranger cards, queries will only return Ranger cards that match the expression.

## Invariants

- Multi-value fields such as `trait`, `keyword`, `text`, and `challenge` are checked element by element:
  - Positive comparisons (`=`, `==`, `?`, `??`) match if **any** value matches. Example: `trait = "food"` matches a card with traits `Food / Aid`.
  - Negative comparisons (`!=`, `!==`, `!?`, `!??`) match only if **none** of the values match. Example: `ch != "injury"` excludes a card if any of its challenge effects mentions `"injury"`.
- All string and text operations work on the raw card text. HTML tags (such as `<b>`, `<i>`, `<f>`) and icon tokens (such as `[harm]`, `[progress]`, `[FIT]`, `[right_arrow]`) are not stripped or interpolated.
- All string, text, and regular expression operations are case-insensitive.
- Localized cards match their localized text. For `trait`, `type`, `energy_aspect`, and `aspect_requirement`, both the localized label and the underlying English/code value match.
- `null` and empty strings (`""`) are treated as equivalent in equality checks.

## Parameter types

### Boolean

Possible values are `true` and `false` (case-insensitive).

### Number

Possible values are integers (including negative numbers), `null`, or one of the string shorthands `-`, `x`, `*`, or `?`. In comparisons with numeric fields and arithmetic operations, those shorthands map as follows:

- `-` => `null`
- `x` => `-2`
- `*` => `-3`
- `?` => `-4`

### String and text

There are two string field types: `string` and `text`. They differ in how exact equality (`==`, `!==`, `??`, `!??`) operates (see below). Both can be compared against strings, `null`, or regular expressions.

String literals must be quoted with `"..."` or `'...'`. Unquoted words are treated as field identifiers. For example, `"fitness"` searches for the word `"fitness"`, while `fitness` references the `fitness` field.

#### Regular expressions

Wrap regular expressions in `/.../` instead of quotes (valid after comparison operators and inside lists). Regular expressions use JavaScript syntax with the `iu` (case-insensitive, Unicode) flags.

Examples:

```
name = /^the/
trait = /^(food|aid)$/
text = /\d+\s*\[harm\]/
```

Regular expressions work with all string comparison operators (`=`, `!=`, `==`, `!==`, `?`, `!?`, `??`, `!??`).

## Operators

### Equals (`=`)

Loose equality operator:

- `boolean`: matches exact boolean value (`true` or `false`).
- `number`: matches exact numeric value.
- `string`: fuzzy-matches the right-hand side within the left-hand side (matching simple search behavior).
- `text`: fuzzy-matches the right-hand side within the left-hand side.

```
is_unique = true
cost = 2
name = "trail mix"
text = "soothes fatigue"
```

Inversion: `!=`

### Exact equals (`==`)

Works like `=` with two differences:

- `string`: requires an exact (case-insensitive) full-value match.
- `text`: requires an exact (case-insensitive) substring match.

```
type == "gear"
name == "trail mix"
text == "<b>Exhaust (use 1 morsel):</b>"
```

Inversion: `!==`

### Contains (`?`)

Checks whether the field loosely matches (`=`) any element in a list `[...]`. Shorthand for chaining `|` expressions.

```
cost ? [0, 1]
trait ? ["food", "tool"]
challenge ? ["fatigue", "injury"]
```

Inversion: `!?`

### Exact contains (`??`)

Same as `?`, but uses exact equality (`==`).

```
type ?? ["gear", "moment"]
text ?? ["<b>Exhaust", "<b>Response:</b>"]
```

Inversion: `!??`

### Numeric comparisons (`>`, `<`, `>=`, `<=`)

Apply to numeric fields and arithmetic expressions.

```
equip <= 2
presence >= 2
harm > 3
progress < 6
```

## Syntax

Top-level BuildQL queries must be a binary expression or a parenthesized group (a bare word stays in simple search mode).

### And (`&`)

Requires both expressions to evaluate to true.

```
cost <= 2 & trait = "tech"
```

### Or (`|`)

Requires either expression to evaluate to true.

```
trait = "food" | trait = "aid"
```

### Groups (`(...)`)

Parentheses group subexpressions and override operator precedence.

```
(cost = 0 | cost = 1) & (trait = "tech" | trait = "tool")
```

### Null (`null`)

Fields can be compared to `null` to test presence or absence.

```
equip = null
challenge != null
```

### Field references

Fields can be compared against other fields of the same type.

```
harm > progress
cost <= equip
```

### Arithmetic (`+`, `-`, `*`, `/`, `%`)

Apply to numeric fields and literals.

```
harm + progress >= 10
cost % 2 = 0
```

### Order of operations

Operators resolve from highest to lowest precedence:

1. Groups `(...)`
2. Multiplicative (`*`, `/`, `%`)
3. Additive (`+`, `-`)
4. Comparisons (`=`, `!=`, `==`, `!==`, `?`, `!?`, `??`, `!??`, `>`, `<`, `>=`, `<=`)
5. AND (`&`)
6. OR (`|`)

Operators at the same precedence level are left-associative (evaluated left to right).

## Challenge effects

Challenge effect text can be queried across all three icons, per icon, or together with main card text:

- `text` (`txt`) searches both main card rules text and all challenge effects (`challenge_sun`, `challenge_mountain`, `challenge_crest`).
- `challenge` (`ch`) searches across all challenge effects on the card.
- `challenge_sun` (`sun`), `challenge_mountain` (`mountain`), and `challenge_crest` (`crest`) target a single challenge icon.

Examples:

```
ch = "suffer 1 injury"
sun != null & crest != null
mountain = "exhaust" & type = "being"
ch = null & type = "being"
```

## Card backs

Every field also accepts a `back:` prefix (for example `back:text`). In Earthborne Rangers, double-sided cards are stored as separate card entries rather than nested back-face payloads, so `back:<field>` resolves the same field values as `<field>`.

## Fields

- **approach_conflict** (number)
  - aliases: `conflict`, `c`
- **approach_connection** (number)
  - aliases: `connection`, `cn`
- **approach_exploration** (number)
  - aliases: `exploration`, `ex`
- **approach_reason** (number)
  - aliases: `reason`, `re`
- **aspect_requirement** (string)
  - aliases: `ar`
  - Aspect required to include the card (`AWA`, `FIT`, `FOC`, `SPI`, or localized name).
- **aspect_requirement_value** (number)
  - aliases: `arv`
- **awareness** (number)
  - aliases: `awa`
  - Aspect card Awareness stat.
- **background** (string)
  - aliases: `bg`
- **category** (string)
  - aliases: `cat`
  - Ranger card category (`personality`, `background`, `specialty`, `reward`, `malady`).
- **challenge** (text)
  - aliases: `ch`
  - Searches across all challenge effects (`challenge_sun`, `challenge_mountain`, `challenge_crest`).
- **challenge_crest** (text)
  - aliases: `crest`
- **challenge_mountain** (text)
  - aliases: `mountain`
- **challenge_sun** (text)
  - aliases: `sun`
- **cost** (number)
  - aliases: `co`
  - Card energy cost.
- **deck_limit** (number)
  - aliases: `dl`, `limit`
- **energy_aspect** (string)
  - aliases: `ea`
  - Energy aspect (`AWA`, `FIT`, `FOC`, `SPI`, or localized name), falling back to `aspect_requirement`.
- **equip** (number)
  - aliases: `eq`
  - Gear equip value.
- **fitness** (number)
  - aliases: `fit`
  - Aspect card Fitness stat.
- **flavor** (text)
  - aliases: `fl`
- **focus** (number)
  - aliases: `foc`
  - Aspect card Focus stat.
- **harm** (number)
  - aliases: `ha`
  - Harm threshold.
- **id** (string)
  - aliases: `code`
  - Card code.
- **illustrator** (string)
  - aliases: `il`, `illu`
- **in_deck** (number)
  - Quantity of this card in the active deck (`null` outside a deck view).
- **is_expert** (boolean)
  - aliases: `xp`
- **is_unique** (boolean)
  - aliases: `un`
- **keyword** (string)
  - aliases: `kw`
- **name** (string)
  - aliases: `na`
- **pack** (string)
  - aliases: `pa`
  - Set/pack code and display name.
- **presence** (number)
  - aliases: `pr`
- **progress** (number)
  - aliases: `pg`
  - Progress threshold.
- **quantity** (number)
  - aliases: `qt`, `qty`
- **set** (string)
  - aliases: `sc`
  - Card set code.
- **specialty** (string)
  - aliases: `sp`
- **spirit** (number)
  - aliases: `spi`
  - Aspect card Spirit stat.
- **text** (text)
  - aliases: `txt`
  - Main card text plus all challenge effects (`challenge_sun`, `challenge_mountain`, `challenge_crest`).
- **token** (string)
  - aliases: `tok`
  - Named token on the card.
- **trait** (string)
  - aliases: `tr`
- **type** (string)
  - aliases: `ty`
  - Card type code (or localized type name).

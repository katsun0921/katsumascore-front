/**
 * Rule: no-unsupported-font-weight
 *
 * font-weight は 400 / 500 / 700 の3段階に統一する（AGENTS.md「font-weight は3段階」）。
 * 見出しの Kaisei Tokumin は 400 / 700 しか読み込まないため、600 や 900 は 700 で表示される。
 * 本文・UI の Noto Sans JP / Inter は可変フォントなので指定どおりの太さになり、書体ごとに見た目がずれる。
 * これを防ぐため、3段階以外の指定を禁止する。SCSS 側は stylelint の
 * declaration-property-value-allowed-list で同じ制限をかけている。
 *
 * Bad:
 *   <p className="font-semibold" />
 *   <p className="font-black" />
 *   <p className="font-[600]" />
 *   <p style={{ fontWeight: 600 }} />
 *   <text fontWeight="900" />
 *
 * Good:
 *   <p className="font-normal" />   // 400
 *   <p className="font-medium" />   // 500
 *   <p className="font-bold" />     // 700
 */

// 3段階以外の Tailwind の太さクラスと、任意値 font-[600] など
const UNSUPPORTED_CLASS_RE = /(?:^|\s|:)(font-(?:thin|extralight|light|semibold|extrabold|black)|font-\[\d+\])(?=\s|$)/

const ALLOWED_VALUES = new Set(['400', '500', '700', 'normal', 'bold', 'inherit'])

/** 文字列・数値リテラルの値を返す。リテラル以外は null。 */
const literalValue = (node) => {
  if (node?.type === 'Literal' && (typeof node.value === 'string' || typeof node.value === 'number')) {
    return String(node.value)
  }
  return null
}

/** className に書かれた文字列（リテラル・テンプレート文字列の固定部分）を集める。 */
const classStrings = (value) => {
  if (!value) return []
  if (value.type === 'Literal' && typeof value.value === 'string') return [value.value]
  if (value.type !== 'JSXExpressionContainer') return []
  const expr = value.expression
  if (expr.type === 'Literal' && typeof expr.value === 'string') return [expr.value]
  if (expr.type === 'TemplateLiteral') return expr.quasis.map((q) => q.value.cooked ?? '')
  return []
}

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Allow only font-weight 400 / 500 / 700.',
    },
    messages: {
      unsupportedClass:
        'Tailwind の太さ "{{value}}" は使えません。font-normal（400）/ font-medium（500）/ font-bold（700）を使ってください。',
      unsupportedValue:
        'font-weight "{{value}}" は使えません。400 / 500 / 700 のいずれかにしてください。',
    },
  },

  create(context) {
    const filename = context.filename ?? context.getFilename()
    if (!filename.match(/\.(tsx|jsx)$/)) return {}

    return {
      JSXAttribute(node) {
        if (node.name.type !== 'JSXIdentifier') return
        const name = node.name.name

        // ── className="font-semibold" など ─────────────────────
        if (name === 'className') {
          for (const str of classStrings(node.value)) {
            const match = str.match(UNSUPPORTED_CLASS_RE)
            if (match) {
              context.report({ node: node.value, messageId: 'unsupportedClass', data: { value: match[1] } })
              return
            }
          }
          return
        }

        // ── SVG の fontWeight="900" ─────────────────────────────
        if (name === 'fontWeight') {
          const value = node.value?.type === 'JSXExpressionContainer' ? node.value.expression : node.value
          const v = literalValue(value)
          if (v !== null && !ALLOWED_VALUES.has(v)) {
            context.report({ node: value, messageId: 'unsupportedValue', data: { value: v } })
          }
          return
        }

        // ── style={{ fontWeight: 600 }} ─────────────────────────
        if (name === 'style' && node.value?.type === 'JSXExpressionContainer') {
          const expr = node.value.expression
          if (expr.type !== 'ObjectExpression') return
          for (const prop of expr.properties) {
            if (prop.type !== 'Property') continue
            const key = prop.key.type === 'Identifier' ? prop.key.name : prop.key.value
            if (key !== 'fontWeight') continue
            const v = literalValue(prop.value)
            if (v !== null && !ALLOWED_VALUES.has(v)) {
              context.report({ node: prop.value, messageId: 'unsupportedValue', data: { value: v } })
            }
          }
        }
      },
    }
  },
}

export default rule

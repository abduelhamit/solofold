// Syntactic VanJS trap rules (no type information). Runs unchanged in ESLint and as an oxlint JS plugin.
const isVal = (n) => n?.type === "MemberExpression" && !n.computed && n.property.name === "val";
const unwrap = (n) => (n?.type === "TSNonNullExpression" || n?.type === "ChainExpression" ? unwrap(n.expression) : n);
// True if a member chain such as todos.val[0].done passes through a `.val` below its top.
const chainHasVal = (n) => {
  for (n = unwrap(n); n?.type === "MemberExpression"; n = unwrap(n.object)) if (isVal(n)) return true;
  return false;
};
const isFn = (n) => /^(Arrow)?Function(Expression|Declaration)$/.test(n.type);
const MUTATORS = new Set(["push", "pop", "shift", "unshift", "splice", "sort", "reverse", "fill", "copyWithin", "set", "add", "delete", "clear"]);

const noStaticVal = {
  meta: { type: "problem", messages: {
    staticRead: "`{{text}}` is read once, so this never updates. Wrap it in a function: `{() => {{text}}}`. see: node_modules/solofold/docs/reactivity.md#bindings",
  } },
  create(context) {
    return {
      MemberExpression(node) {
        if (!isVal(node)) return;
        let inJsx = false;
        for (let p = node.parent; p; p = p.parent) {
          if (p.type === "JSXExpressionContainer") inJsx = true;
          // A function placed in JSX ({() => ...}, onClick={...}) or passed to derive is re-run, so reads inside it are live.
          if (isFn(p) && (p.parent?.type === "JSXExpressionContainer" ||
              (p.parent?.type === "CallExpression" && /derive$/.test(context.sourceCode.getText(p.parent.callee))))) return;
        }
        if (inJsx) context.report({ node, messageId: "staticRead", data: { text: context.sourceCode.getText(node) } });
      },
    };
  },
};

const noValMutation = {
  meta: { type: "problem", messages: {
    mutation: "`{{text}}` changes the value in place; VanJS compares by identity, so nothing re-renders. Assign a new value: `x.val = [...x.val, item]` or `{ ...x.val, key }`. see: node_modules/solofold/docs/reactivity.md#replace-dont-mutate",
  } },
  create(context) {
    const report = (node) => context.report({ node, messageId: "mutation", data: { text: context.sourceCode.getText(node) } });
    return {
      CallExpression(node) {
        const c = unwrap(node.callee);
        if (c.type === "MemberExpression" && !c.computed && MUTATORS.has(c.property.name) && chainHasVal(c.object)) report(node);
      },
      AssignmentExpression(node) { if (!isVal(unwrap(node.left)) && chainHasVal(node.left)) report(node.left); },
      UpdateExpression(node) { if (!isVal(unwrap(node.argument)) && chainHasVal(node.argument)) report(node.argument); },
      UnaryExpression(node) { if (node.operator === "delete" && chainHasVal(node.argument)) report(node.argument); },
    };
  },
};

export default { meta: { name: "van" }, rules: { "no-static-val": noStaticVal, "no-val-mutation": noValMutation } };

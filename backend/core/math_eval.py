# SPDX-License-Identifier: AGPL-3.0-or-later

import ast
import math

_PGFMATH_FUNCS = {
    "sin": lambda u: math.sin(math.radians(u)),
    "cos": lambda u: math.cos(math.radians(u)),
    "tan": lambda u: math.tan(math.radians(u)),
    "asin": lambda u: math.degrees(math.asin(u)),
    "acos": lambda u: math.degrees(math.acos(u)),
    "atan": lambda u: math.degrees(math.atan(u)),
    "deg": math.degrees,
    "rad": math.radians,
    "ln": math.log,
    "log10": math.log10,
    "log2": math.log2,
    "exp": math.exp,
    "sqrt": math.sqrt,
    "abs": abs,
    "sinh": math.sinh,
    "cosh": math.cosh,
    "tanh": math.tanh,
    "floor": math.floor,
    "ceil": math.ceil,
    "round": round,
}

_PGFMATH_CONSTS = {
    "pi": math.pi,
    "e": math.e,
}


def _eval_ast_node(node: ast.AST, x_val: float) -> float:
    if isinstance(node, ast.Expression):
        return _eval_ast_node(node.body, x_val)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.Name):
        if node.id == "x":
            return float(x_val)
        if node.id in _PGFMATH_CONSTS:
            return _PGFMATH_CONSTS[node.id]
        raise ValueError(f"Unbekannte Variable: {node.id}")
    if isinstance(node, ast.UnaryOp):
        val = _eval_ast_node(node.operand, x_val)
        if isinstance(node.op, ast.UAdd):
            return +val
        if isinstance(node.op, ast.USub):
            return -val
    if isinstance(node, ast.BinOp):
        left = _eval_ast_node(node.left, x_val)
        right = _eval_ast_node(node.right, x_val)
        if isinstance(node.op, ast.Add):
            return left + right
        if isinstance(node.op, ast.Sub):
            return left - right
        if isinstance(node.op, ast.Mult):
            return left * right
        if isinstance(node.op, ast.Div):
            return left / right
        if isinstance(node.op, ast.Pow):
            return float(left ** right)
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and len(node.args) == 1:
        fn = _PGFMATH_FUNCS.get(node.func.id)
        if fn is not None:
            return float(fn(_eval_ast_node(node.args[0], x_val)))
    raise ValueError("Nicht unterstützter Ausdruck")


def _eval_pgfmath_func(func_str: str, x_val: float) -> float | None:
    if not func_str or len(func_str) > 500:
        return None
    expr = func_str.replace("\\x", "x").replace("^", "**").strip()
    try:
        tree = ast.parse(expr, mode="eval")
        res = _eval_ast_node(tree, x_val)
        if math.isfinite(res):
            return res
    except Exception:
        return None
    return None

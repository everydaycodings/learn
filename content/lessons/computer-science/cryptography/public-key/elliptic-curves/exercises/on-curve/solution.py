# True when the point [x, y] is on y^2 = x^3 + 2x + 2 (mod 17).
def on_curve(point):
    x, y = point
    left = y * y % P
    right = (x ** 3 + A * x + B) % P
    return left == right

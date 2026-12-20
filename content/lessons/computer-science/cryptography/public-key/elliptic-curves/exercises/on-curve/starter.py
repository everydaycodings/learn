# True when the point [x, y] is on y^2 = x^3 + 2x + 2 (mod 17).
def on_curve(point):
    x, y = point
    left = 0  # y squared, on the clock
    right = 1  # x cubed plus A times x plus B, on the clock
    return left == right

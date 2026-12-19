# Row r of the state slides r columns to the left, wrapping around.
# The state is column by column: the byte at (row, col) is at index 4 * col + row.
def shift_rows(state):
    out = [0] * 16
    for col in range(4):
        for row in range(4):
            out[4 * col + row] = state[4 * col + row]  # not finished: take it from another column
    return out

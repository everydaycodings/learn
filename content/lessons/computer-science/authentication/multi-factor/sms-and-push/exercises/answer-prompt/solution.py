# Alice taps approve on a prompt. `number` is the number the login screen shows, `typed` is what she typed on the phone (None if she typed nothing),
# `matching` says whether number matching is on, and `age` is how many seconds the prompt has been waiting.
# Answer "expired" after more than 60 seconds, "wrong-number" if matching is on and she did not type the number, else "approved".
def answer_prompt(number, typed, matching, age):
    if age > 60:
        return "expired"
    if matching and typed != number:
        return "wrong-number"
    return "approved"

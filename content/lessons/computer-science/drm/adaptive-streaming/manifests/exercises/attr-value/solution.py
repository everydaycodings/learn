# Return the value of one attribute in a list such as A=1,B="x,y" (without quotes), or "" if it is not there.
def attr_value(lst, name):
    i = 0
    while i < len(lst):
        eq = lst.find("=", i)
        if eq < 0:
            break
        quoted = lst[eq + 1:eq + 2] == '"'
        start = eq + (2 if quoted else 1)
        end = lst.find('"' if quoted else ",", start)
        if end < 0:
            end = len(lst)
        if lst[i:eq] == name:
            return lst[start:end]
        i = end + (2 if quoted else 1)
    return ""

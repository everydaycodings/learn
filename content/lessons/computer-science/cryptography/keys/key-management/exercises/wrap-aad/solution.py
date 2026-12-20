def wrap_aad(key_id, context):
    return [key_id] + list(context.encode())

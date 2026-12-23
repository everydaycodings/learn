// facts: nonce (the one in the response), outstanding (the one this CDM sent), signature (the server signature holds), opens (the sealed license opens for this device), today, lastDay.
type Facts = { nonce: string; outstanding: string; signature: boolean; opens: boolean; today: number; lastDay: number }

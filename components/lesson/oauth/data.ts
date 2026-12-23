// The one flow every figure of the OAuth lesson shows: alice, printshop.example, and example.com's sign-in and photo servers. Values come from lib/oauth.ts.
import { ALL, Client, NOW, SCOPE, World, challengeS256, param } from "@/lib/oauth"

const world = new World(ALL)
const client = new Client(ALL)
const authz = world.authorize(client.request(), NOW)
const issued = client.finish(world, authz, NOW + 2)

export const RUN = {
  verifier: client.verifier,
  challenge: challengeS256(client.verifier),
  state: client.state,
  url: client.url(),
  code: param(authz.location, "code"),
  callback: authz.location,
  token: issued.access,
  photos: world.api(issued.access, SCOPE, NOW + 3).text,
}

export const PARTIES = [
  { id: "alice", name: "Alice and her browser", role: "resource owner" },
  { id: "client", name: "printshop.example", role: "client" },
  { id: "as", name: "example.com sign-in", role: "authorization server" },
  { id: "rs", name: "example.com photos", role: "resource server" },
] as const

export type Step = { title: string; channel: "front" | "back"; active: number[]; message: string; reply?: string; text: string }

export const STEPS: Step[] = [
  { title: "Alice asks printshop to print her photos", channel: "front", active: [0, 1, 2],
    message: `GET example.com/oauth/authorize?response_type=code&client_id=printshop&scope=photos:read&state=${RUN.state}&code_challenge=${RUN.challenge}&code_challenge_method=S256`,
    text: "printshop makes two fresh secrets, a verifier it keeps and a state it remembers, and works out a challenge from the verifier. Then it sends alice's browser to example.com with a request that names the app, the scope it wants and the challenge. No password is in this request, and printshop has none." },
  { title: "Alice signs in at example.com and says yes", channel: "front", active: [0, 2],
    message: "alice types her password into example.com's page. example.com shows: printshop wants to read your photos. Allow?",
    text: "This is the one place alice's password goes, and it is the real example.com. If she had been asked for it on printshop's page, she could not tell a real request from a copy. When she taps Allow, example.com makes a one-use code that stands for this approval." },
  { title: "The code comes back through the browser", channel: "front", active: [0, 1, 2],
    message: `redirect to ${RUN.callback}`,
    text: "example.com sends the browser to the redirect address printshop registered, with the code and the state added. The code is only a ticket. On its own it is not an access token, and the next step needs the verifier that only printshop holds." },
  { title: "printshop swaps the code for a token, directly", channel: "back", active: [1, 2],
    message: `POST example.com/oauth/token  grant_type=authorization_code  code=${RUN.code}  redirect_uri=https://printshop.example/callback  client_id=printshop  code_verifier=${RUN.verifier}`,
    reply: `200  access_token=${RUN.token}  scope=photos:read`,
    text: "Now printshop talks to example.com straight, with no browser in between. example.com hashes the verifier and compares it with the challenge it stored. They match, so it hands over an access token. A thief who copied the code from the redirect has no verifier and gets nothing." },
  { title: "printshop reads the photos with the token", channel: "back", active: [1, 3],
    message: `GET api.example.com/photos  Authorization: Bearer ${RUN.token}`,
    reply: `200  ${RUN.photos}`,
    text: "The photo server checks the token and its scope, then answers. The token lets printshop read photos for as long as it lives (an hour here). It does not let printshop write or delete, and it is not alice's password." },
]

type Item = { id: string; name: string; first: [number, number, number, number] } // the first step at which alice, client, as, rs hold it; 9 means never
export const ITEMS: Item[] = [
  { id: "password", name: "alice's password", first: [0, 9, 1, 9] },
  { id: "verifier", name: "code_verifier", first: [9, 0, 3, 9] },
  { id: "challenge", name: "code_challenge", first: [0, 0, 0, 9] },
  { id: "code", name: "authorization code", first: [2, 2, 1, 9] },
  { id: "token", name: "access token", first: [9, 3, 3, 4] },
]
export const holds = (item: Item, party: number, step: number) => item.first[party] <= step

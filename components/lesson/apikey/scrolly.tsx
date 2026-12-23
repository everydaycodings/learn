"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { Figure } from "./figures"
import "./ak.css"

export function ApikeyScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }

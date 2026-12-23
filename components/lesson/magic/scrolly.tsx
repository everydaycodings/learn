"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { Figure } from "./figures"
import "./ml.css"

export function MagicScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }

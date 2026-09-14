import { expect, it } from "vitest"
import * as button from "../components/ui/button"
import * as oldButton from "../components/reui/button"
import * as input from "../components/ui/input"
import * as oldInput from "../components/reui/input"
import * as select from "../components/ui/select"
import * as oldSelect from "../components/reui/select"
import * as separator from "../components/ui/separator"
import * as oldSeparator from "../components/reui/separator"
import * as skeleton from "../components/ui/skeleton"
import * as oldSkeleton from "../components/reui/skeleton"
import * as spinner from "../components/ui/spinner"
import * as oldSpinner from "../components/reui/spinner"

it.each([
  ["button", button, oldButton],
  ["input", input, oldInput],
  ["select", select, oldSelect],
  ["separator", separator, oldSeparator],
  ["skeleton", skeleton, oldSkeleton],
  ["spinner", spinner, oldSpinner],
])(
  "preserves the public %s export surface on both supported paths",
  (_, current, previous) => {
    expect(Object.keys(previous).sort()).toEqual(Object.keys(current).sort())
    for (const name of Object.keys(current)) {
      expect(typeof Reflect.get(previous, name)).toBe("function")
      expect(typeof Reflect.get(current, name)).toBe("function")
    }
  }
)

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import type { SigninTenantOption } from "@ooiai/stackloom-auth"

import {
  buildAccountSigninPayload,
  buildSigninQueryPayload,
} from "./signin.helpers.ts"

const ACTIVE_MEMBERSHIP: SigninTenantOption = {
  membership_id: "membership-active",
  tenant_id: "tenant-exact",
  tenant_name: "Example tenant",
  display_name: "Ada",
  status: 1,
  user_id: "user-one",
  username: "ada",
  nickname: null,
  role_ids: ["role-one"],
  role_names: ["Member"],
  role_codes: ["WEB::MEMBER"],
}

describe("H5 signin payload helpers", () => {
  it("builds the tenant-query payload with the backend password and captcha shape", () => {
    assert.deepEqual(
      buildSigninQueryPayload(
        { account: "admin", password: "password123" },
        { x: 238, y: 0 },
      ),
      {
        account: "admin",
        password: "9df7a7314e3884b26222e2ccd834aa24",
        code: '{"x":238,"y":0}',
      },
    )
  })

  it("preserves the exact active membership and tenant pair for final signin", () => {
    const query = {
      account: "admin",
      password: "hashed-password",
      code: '{"x":238,"y":0}',
    }

    assert.deepEqual(buildAccountSigninPayload(query, ACTIVE_MEMBERSHIP), {
      ...query,
      membership_id: "membership-active",
      tenant_id: "tenant-exact",
    })
  })

  it("blocks inactive memberships before final signin", () => {
    assert.throws(
      () =>
        buildAccountSigninPayload(
          {
            account: "admin",
            password: "hashed-password",
            code: '{"x":238,"y":0}',
          },
          { ...ACTIVE_MEMBERSHIP, status: 0 },
        ),
      /inactive membership/,
    )
  })
})

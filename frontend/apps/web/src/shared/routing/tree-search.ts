import { createSearchValidator, type SearchCodec } from "./search-codec"

export const nodeSearch: SearchCodec<string | null> = {
  keys: ["node"],
  read: (params) => params.get("node"),
  write: (value, params) => {
    if (value) params.set("node", value)
  },
}

export const treeSearchCodec: SearchCodec<string> = {
  keys: ["tree"],
  read: (params) => params.get("tree") ?? "",
  write: (value, params) => {
    if (value.trim()) params.set("tree", value.trim())
  },
}

const validateNode = createSearchValidator(nodeSearch)
const validateTree = createSearchValidator(treeSearchCodec)
export const validateTreeSearch = (search: Record<string, unknown>) =>
  validateTree(validateNode(search))

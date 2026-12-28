const fault = code=>Object.assign(Error(code),{code})
module.exports = {fault}

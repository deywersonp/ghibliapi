const jsonServer = require('json-server');
const express = require('express');
const clone = require('clone');
const data = require('../data.json');
const url = require('url');
const path = require('path');

const ROOT_FOLDER = path.join(__dirname, '..');

const app = jsonServer.create()
const router = jsonServer.router(clone(data))

app.use((req, res, next) => {
  if (req.path === '/') return next()
  router.db.setState(clone(data))
  next()
})

app.use((req, res, next) => {
  req.customSearch = {}
  const reservedParams = ['fields', 'limit', '_sort', '_order', '_page', '_start', '_end']

  Object.keys(req.query).forEach(param => {
    if (!reservedParams.includes(param)) {
      req.customSearch[param] = req.query[param]
      delete req.query[param]
    }
  })

  next()
})

app.use(jsonServer.defaults({
  logger: process.env.NODE_ENV !== 'production'
}))

app.use('/public', express.static(path.join(ROOT_FOLDER, 'public')));

app.use(router)

filterFields = (obj, fields) => {
  Object.keys(obj).forEach((prop) => {
    if (!fields.includes(prop)) {
      delete obj[prop]
    }
  })
  return obj
}

router.render = (req, res) => {
  const defaultLimit = 50
  const maxLimit = 250
  var data = res.locals.data
  var query = url.parse(req.originalUrl, true).query

  if (req.customSearch && Object.keys(req.customSearch).length > 0 && data.constructor === Array) {
    Object.keys(req.customSearch).forEach(param => {
      const searchTerm = req.customSearch[param].toLowerCase()
      data = data.filter((item) => {
        const fieldValue = item[param]
        if (fieldValue === null || fieldValue === undefined) return false

        if (typeof fieldValue === 'string') {
          return fieldValue.toLowerCase().includes(searchTerm)
        }

        if (typeof fieldValue === 'number') {
          return fieldValue.toString().includes(searchTerm)
        }

        if (Array.isArray(fieldValue)) {
          return fieldValue.some(val =>
            val && val.toString().toLowerCase().includes(searchTerm)
          )
        }

        return false
      })
    })
  }

  if (query.fields) {
    var fields = query.fields.split(',')
    if (data.constructor === Array) {
      data = data.map((obj) => filterFields(obj, fields))
    }
    if (data.constructor === Object) {
      data = filterFields(data, fields)
    }
  }
  if (query.limit) {
    if (data.constructor === Array) {
      data.length = Math.min(Math.min(query.limit, data.length), maxLimit)
    }
  }
  res.jsonp(data)
}


module.exports = app

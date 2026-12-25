import { ObjectId } from 'mongodb'

import { dbService } from '../../services/db.service.js'
import { logger } from '../../services/logger.service.js'
import { asyncLocalStorage } from '../../services/als.service.js'

export const orderService = {
  query,
  getById,
  add,
  update,
  remove,
}

async function query(loggedinUser) {
  try {
    const criteria = {
      $or: [
        { 'buyer.id': loggedinUser._id },
        { 'seller.id': loggedinUser._id },
      ],
    }

    const collection = await dbService.getCollection('order')
    return await collection.find(criteria).toArray()
  } catch (err) {
    logger.error('cannot find orders', err)
    throw err
  }
}

async function getById(orderId) {
  try {
    const _id =
      ObjectId.isValid(orderId) && orderId.length === 24
        ? ObjectId.createFromHexString(orderId)
        : orderId

    const collection = await dbService.getCollection('order')
    return await collection.findOne({ _id })
  } catch (err) {
    logger.error(`while finding order ${orderId}`, err)
    throw err
  }
}

async function add(order) {
  try {
    const collection = await dbService.getCollection('order')

    const orderToSave = {
      ...order,
      createdAt: Date.now(),
      status: 'Pending',
    }

    const result = await collection.insertOne(orderToSave)

    return {
      ...orderToSave,
      _id: result.insertedId,
    }
  } catch (err) {
    logger.error('cannot add order', err)
    throw err
  }
}

async function update(order) {
  try {
    const collection = await dbService.getCollection('order')

    const criteria = {
      _id:
        ObjectId.isValid(order._id) && order._id.length === 24
          ? ObjectId.createFromHexString(order._id)
          : order._id,
    }

    const result = await collection.updateOne(criteria, {
      $set: { status: order.status },
    })

    if (!result.matchedCount) {
      throw new Error('Order not found')
    }

    return await collection.findOne(criteria)
  } catch (err) {
    logger.error(`cannot update order ${order._id}`, err)
    throw err
  }
}

async function remove(orderId) {
  const { loggedinUser } = asyncLocalStorage.getStore()
  const { _id: ownerId, isAdmin } = loggedinUser

  try {
    const criteria = _buildIdCriteria(orderId)

    if (!isAdmin) criteria['owner._id'] = ownerId

    const collection = await dbService.getCollection('order')
    const res = await collection.deleteOne(criteria)

    if (res.deletedCount === 0) throw new Error('Not your order')

    return orderId
  } catch (err) {
    logger.error(`cannot remove gig ${orderId}`, err)
    throw err
  }
}

function _buildIdCriteria(id) {
  const _id =
    ObjectId.isValid(id) && id.length === 24
      ? ObjectId.createFromHexString(id)
      : id

  return { _id }
}
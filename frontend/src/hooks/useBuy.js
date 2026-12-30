import { useState } from 'react'
import toast from 'react-hot-toast'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiErrorMessage } from '../services/api'
import { studyApi } from '../services/studyService'

/** Buying and saving a product, shared by the product page and the cards. */
export default function useBuy(product) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState('')

  const act = (key, run) => async () => {
    if (!user) return navigate('/login', { state: { from: location } })
    if (user.role === 'admin') return toast.error('Admin accounts cannot buy. Use a student account.')
    setBusy(key)
    try {
      await run()
    } catch (e) {
      toast.error(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }
  const add = () => studyApi.post('/cart', { product_id: product.id })
  const buy = act('buy', async () => {
    if (product.is_physical) return navigate(`/checkout/${product.slug}`)
    if (product.is_free) {
      await studyApi.post('/orders', { product_id: product.id, payment_method: 'razorpay' })
      toast.success('Added to your library')
      return navigate('/dashboard/library')
    }
    await add()
    navigate('/dashboard/cart')
  })
  return { busy, act, add, buy }
}

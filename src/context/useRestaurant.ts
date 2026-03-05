import { useContext } from 'react'
import { RestaurantContext } from './restaurantContextObject'

export const useRestaurant = () => {
  const context = useContext(RestaurantContext)

  if (!context) {
    throw new Error('useRestaurant debe usarse dentro de RestaurantProvider')
  }

  return context
}

import {
  assertAdmin,
  buildShiprocketCreateOrderPayload,
  corsHeaders,
  createAuthedSupabase,
  extractShiprocketIds,
  getShiprocketToken,
  jsonResponse,
  loadShiprocketSettings,
  shiprocketRequest,
} from '../_shared/shiprocket.ts'

type PushOrderRequest = {
  orderId: number
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { user, serviceClient } = await createAuthedSupabase(req)
    await assertAdmin(serviceClient, user.id)

    const body = await req.json() as PushOrderRequest
    if (!body.orderId) return jsonResponse({ error: 'orderId is required.' }, 400)

    const { data: order, error: orderError } = await serviceClient
      .from('marketplace_orders')
      .select(`
        *,
        marketplace_order_items (*)
      `)
      .eq('id', body.orderId)
      .maybeSingle()

    if (orderError) return jsonResponse({ error: orderError.message }, 500)
    if (!order) return jsonResponse({ error: 'Order not found.' }, 404)
    if (order.status !== 'seller_accepted' && order.status !== 'shiprocket_pending') {
      return jsonResponse({ error: 'Order must be seller-accepted before Shiprocket push.' }, 400)
    }

    const { data: warehouse, error: warehouseError } = await serviceClient
      .from('seller_warehouses')
      .select('shiprocket_pickup_location_name, warehouse_name')
      .eq('user_id', order.seller_user_id)
      .maybeSingle()

    if (warehouseError) return jsonResponse({ error: warehouseError.message }, 500)
    if (!warehouse?.shiprocket_pickup_location_name) {
      return jsonResponse({ error: 'Seller Shiprocket pickup location name is not configured.' }, 400)
    }

    const settings = await loadShiprocketSettings(serviceClient)
    const token = await getShiprocketToken(serviceClient, settings)

    await serviceClient.rpc('admin_mark_shiprocket_pending', { p_order_id: body.orderId })

    const createPayload = await buildShiprocketCreateOrderPayload(
      serviceClient,
      order,
      warehouse.shiprocket_pickup_location_name,
      settings,
    )

    const created = await shiprocketRequest(settings, token, settings.create_order_path, {
      method: 'POST',
      body: JSON.stringify(createPayload),
    })

    const { shiprocketOrderId, shiprocketShipmentId } = extractShiprocketIds(created as Record<string, unknown>)

    if (!shiprocketShipmentId) {
      return jsonResponse({ error: 'Shiprocket order created but shipment id was missing.' }, 502)
    }

    const assignPayload: Record<string, unknown> = {
      shipment_id: shiprocketShipmentId,
    }
    if (order.shipping_courier_company_id) {
      assignPayload.courier_id = order.shipping_courier_company_id
    }

    const assigned = await shiprocketRequest(settings, token, settings.assign_awb_path, {
      method: 'POST',
      body: JSON.stringify(assignPayload),
    })

    const awbCode = String(assigned.response?.data?.awb_code ?? assigned.awb_code ?? assigned.data?.awb_code ?? '')

    const { error: completeError } = await serviceClient.rpc('admin_complete_shiprocket_push', {
      p_order_id: body.orderId,
      p_shiprocket_order_id: shiprocketOrderId || null,
      p_shiprocket_shipment_id: shiprocketShipmentId,
      p_awb_code: awbCode,
      p_courier_name: order.shipping_courier_name,
    })

    if (completeError) return jsonResponse({ error: completeError.message }, 500)

    return jsonResponse({
      ok: true,
      shiprocketOrderId,
      shiprocketShipmentId,
      awbCode,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    const status = message === 'Unauthorized' ? 401 : message === 'Admin access required.' ? 403 : 500
    return jsonResponse({ error: message }, status)
  }
})

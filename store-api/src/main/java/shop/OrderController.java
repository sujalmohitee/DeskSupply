package shop;
import java.security.Principal;
import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/orders")
class OrderController {
  record Line(String productId, int qty) {}
  private final Orders orders; private final MongoTemplate db;
  OrderController(Orders o, MongoTemplate d) { orders = o; db = d; }

  @GetMapping List<Order> mine(Principal me) { return orders.findByUser(me.getName()); }

  @PostMapping Order create(@RequestBody List<Line> lines, @RequestHeader("Idempotency-Key") String header, Principal me) {
    if (lines.isEmpty() || lines.stream().anyMatch(l -> l.qty() < 1 || l.qty() > 20))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    var key = me.getName() + ":" + header;
    Order order;
    try { // the unique key makes retries and double clicks safe
      order = orders.insert(new Order(null, key, me.getName(), List.of(), 0, "PENDING"));
    } catch (DuplicateKeyException e) { return orders.findByRequestKey(key); }

    var items = new ArrayList<Item>();
    for (var l : lines) {
      var q = Query.query(Criteria.where("_id").is(l.productId()).and("stock").gte(l.qty()));
      var p = db.findAndModify(q, new Update().inc("stock", -l.qty()), Product.class); // atomic
      if (p == null) {
        items.forEach(i -> db.updateFirst(Query.query(Criteria.where("_id").is(i.productId())),
          new Update().inc("stock", i.qty()), Product.class));
        orders.save(order.with(List.of(), 0, "FAILED"));
        throw new ResponseStatusException(HttpStatus.CONFLICT, "Out of stock");
      }
      items.add(new Item(p.id(), l.qty(), p.price())); // price comes from the database, not the browser
    }
    int total = items.stream().mapToInt(i -> i.price() * i.qty()).sum();
    return orders.save(order.with(items, total, "CREATED"));
  }

  @PostMapping("/{id}/pay") Order pay(@PathVariable String id, Principal me) { // mock payment
    var q = Query.query(Criteria.where("_id").is(id).and("user").is(me.getName()).and("status").is("CREATED"));
    if (db.updateFirst(q, Update.update("status", "PAID"), Order.class).getModifiedCount() == 0)
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Order cannot be paid");
    return orders.findById(id).orElseThrow();
  }
}
